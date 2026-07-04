-- Supabase Database Schema for AetherFlow 4.0
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- TABLE: users
create table if not exists public.users (
  id uuid references auth.users on delete cascade primary key,
  github_username text,
  avatar_url text,
  github_token text, -- Stores user's GitHub API token for deployment sync
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  total_projects integer default 0 not null,
  total_checks_run integer default 0 not null
);

-- TABLE: projects
create table if not exists public.projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete cascade not null,
  project_name text not null,
  description text,
  files jsonb not null default '{}'::jsonb, -- stores all file names and contents
  language text default 'javascript',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  last_score integer default 0,
  is_deployed boolean default false not null,
  deploy_url text
);

-- TABLE: check_history
create table if not exists public.check_history (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects(id) on delete cascade not null,
  run_at timestamp with time zone default timezone('utc'::text, now()) not null,
  overall_score integer not null,
  layer_results jsonb not null, -- Stores all 10 layer outputs
  ai_models_used text[] not null,
  fix_suggestions jsonb -- Top suggestions
);

-- TABLE: deployments
create table if not exists public.deployments (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects(id) on delete cascade not null,
  deployed_at timestamp with time zone default timezone('utc'::text, now()) not null,
  deploy_url text not null,
  platform text not null, -- 'vercel' or 'netlify'
  status text not null -- 'live', 'failed', 'building'
);

-- TABLE: project_snapshots (AetherFlow Version Control)
create table if not exists public.project_snapshots (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  files jsonb not null,
  snapshot_name text not null
);

-- Create Indexes for performance optimization
create index if not exists idx_projects_user_id on public.projects(user_id);
create index if not exists idx_check_history_project_id on public.check_history(project_id);
create index if not exists idx_deployments_project_id on public.deployments(project_id);
create index if not exists idx_project_snapshots_project_id on public.project_snapshots(project_id);

-- Row Level Security (RLS) setup
alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.check_history enable row level security;
alter table public.deployments enable row level security;
alter table public.project_snapshots enable row level security;

-- Policies
create policy "Users can read/write their own user profile." on public.users
  for all using (auth.uid() = id);

create policy "Users can read/write their own projects." on public.projects
  for all using (auth.uid() = user_id);

create policy "Users can view history of their own projects." on public.check_history
  for all using (
    exists (
      select 1 from public.projects 
      where projects.id = check_history.project_id 
      and projects.user_id = auth.uid()
    )
  );

create policy "Users can view deployments of their own projects." on public.deployments
  for all using (
    exists (
      select 1 from public.projects 
      where projects.id = deployments.project_id 
      and projects.user_id = auth.uid()
    )
  );

create policy "Users can manage snapshots of their own projects." on public.project_snapshots
  for all using (
    exists (
      select 1 from public.projects 
      where projects.id = project_snapshots.project_id 
      and projects.user_id = auth.uid()
    )
  );

-- Automatically create users record on Auth Sign Up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, github_username, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'user_name', new.raw_user_meta_data->>'preferred_username'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- DATABASE RPC FUNCTIONS

-- 1. saveProject(userId, projectData)
create or replace function public.save_project(
  p_id uuid,
  p_user_id uuid,
  p_project_name text,
  p_description text,
  p_files jsonb,
  p_language text,
  p_last_score integer,
  p_is_deployed boolean,
  p_deploy_url text
) returns jsonb as $$
declare
  v_project jsonb;
  v_id uuid;
begin
  -- Security check: Ensure user is only updating/saving their own projects
  if p_user_id <> auth.uid() then
    raise exception 'Unauthorized: User ID mismatch';
  end if;
  
  if p_id is not null then
    if not exists (select 1 from public.projects where id = p_id and user_id = p_user_id) then
      raise exception 'Unauthorized: Cannot modify a project that you do not own';
    end if;
  end if;

  v_id := coalesce(p_id, uuid_generate_v4());
  
  insert into public.projects (id, user_id, project_name, description, files, language, last_score, is_deployed, deploy_url, updated_at)
  values (v_id, p_user_id, p_project_name, p_description, p_files, p_language, p_last_score, p_is_deployed, p_deploy_url, now())
  on conflict (id) do update set
    project_name = excluded.project_name,
    description = excluded.description,
    files = excluded.files,
    language = excluded.language,
    last_score = excluded.last_score,
    is_deployed = excluded.is_deployed,
    deploy_url = excluded.deploy_url,
    updated_at = now()
  returning to_jsonb(projects.*) into v_project;
  
  -- Update user total projects count
  update public.users set total_projects = (select count(*) from public.projects where user_id = p_user_id) where id = p_user_id;
  
  return v_project;
end;
$$ language plpgsql security definer;

-- 2. loadUserProjects(userId)
create or replace function public.load_user_projects(p_user_id uuid)
returns setof public.projects as $$
begin
  -- Security check
  if p_user_id <> auth.uid() then
    raise exception 'Unauthorized: Cannot read projects for other users';
  end if;

  return query select * from public.projects where user_id = p_user_id order by updated_at desc;
end;
$$ language plpgsql security definer;

-- 3. saveCheckResult(projectId, results)
create or replace function public.save_check_result(
  p_project_id uuid,
  p_overall_score integer,
  p_layer_results jsonb,
  p_ai_models_used text[],
  p_fix_suggestions jsonb
) returns void as $$
declare
  v_user_id uuid;
begin
  -- Security check: Verify project ownership
  select user_id into v_user_id from public.projects where id = p_project_id;
  if v_user_id is null or v_user_id <> auth.uid() then
    raise exception 'Unauthorized project owner check failed';
  end if;

  insert into public.check_history (project_id, overall_score, layer_results, ai_models_used, fix_suggestions, run_at)
  values (p_project_id, p_overall_score, p_layer_results, p_ai_models_used, p_fix_suggestions, now());
  
  update public.projects set last_score = p_overall_score where id = p_project_id;
  
  update public.users set total_checks_run = coalesce(total_checks_run, 0) + 1 where id = v_user_id;
end;
$$ language plpgsql security definer;

-- 4. getCheckHistory(projectId)
create or replace function public.get_check_history(p_project_id uuid)
returns setof public.check_history as $$
declare
  v_user_id uuid;
begin
  -- Security check
  select user_id into v_user_id from public.projects where id = p_project_id;
  if v_user_id is null or v_user_id <> auth.uid() then
    raise exception 'Unauthorized project owner check failed';
  end if;

  return query select * from public.check_history where project_id = p_project_id order by run_at desc limit 10;
end;
$$ language plpgsql security definer;

-- 5. markDeployed(projectId, deployUrl, platform)
create or replace function public.mark_deployed(
  p_project_id uuid,
  p_deploy_url text,
  p_platform text,
  p_status text
) returns void as $$
declare
  v_user_id uuid;
begin
  -- Security check
  select user_id into v_user_id from public.projects where id = p_project_id;
  if v_user_id is null or v_user_id <> auth.uid() then
    raise exception 'Unauthorized project owner check failed';
  end if;

  update public.projects set is_deployed = true, deploy_url = p_deploy_url where id = p_project_id;
  
  insert into public.deployments (project_id, deploy_url, platform, status, deployed_at)
  values (p_project_id, p_deploy_url, p_platform, p_status, now());
end;
$$ language plpgsql security definer;

-- 6. create_snapshot(project_id, snapshot_name)
create or replace function public.create_snapshot(
  p_project_id uuid,
  p_snapshot_name text
) returns uuid as $$
declare
  v_files jsonb;
  v_snapshot_id uuid;
  v_user_id uuid;
begin
  -- Security check
  select user_id, files into v_user_id, v_files from public.projects where id = p_project_id;
  if v_user_id is null or v_user_id <> auth.uid() then
    raise exception 'Unauthorized project owner check failed';
  end if;
  
  insert into public.project_snapshots (project_id, files, snapshot_name, created_at)
  values (p_project_id, v_files, p_snapshot_name, now())
  returning id into v_snapshot_id;
  
  return v_snapshot_id;
end;
$$ language plpgsql security definer;

-- 7. rollback_to_snapshot(snapshot_id)
create or replace function public.rollback_to_snapshot(
  p_snapshot_id uuid
) returns jsonb as $$
declare
  v_project_id uuid;
  v_files jsonb;
  v_updated_project jsonb;
  v_user_id uuid;
begin
  -- Security check
  select s.project_id, s.files, p.user_id 
  into v_project_id, v_files, v_user_id 
  from public.project_snapshots s
  join public.projects p on s.project_id = p.id
  where s.id = p_snapshot_id;

  if v_user_id is null or v_user_id <> auth.uid() then
    raise exception 'Unauthorized or snapshot not found';
  end if;
  
  update public.projects 
  set files = v_files, updated_at = now()
  where id = v_project_id
  returning to_jsonb(projects.*) into v_updated_project;
  
  return v_updated_project;
end;
$$ language plpgsql security definer;
