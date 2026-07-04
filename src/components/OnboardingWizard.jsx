import React, { useState } from 'react';

const STEPS = [
  {
    id: 1,
    title: 'Welcome to AetherFlow 4.0',
    subtitle: 'The most powerful AI coding IDE in the browser.',
    icon: '🚀',
    fields: null,
  },
  {
    id: 2,
    title: 'Connect Your AI Backend',
    subtitle: 'Enter your deployed Cloudflare Worker URLs.',
    icon: '⚙️',
    fields: [
      { key: 'routerUrl',    label: 'AI Router Worker URL',      placeholder: 'https://ai-router.your-subdomain.workers.dev' },
      { key: 'pipelineUrl', label: 'Pipeline Worker URL',        placeholder: 'https://ai-pipeline.your-subdomain.workers.dev' },
      { key: 'generatorUrl',label: 'Code Generator Worker URL',  placeholder: 'https://ai-generator.your-subdomain.workers.dev' },
    ],
  },
  {
    id: 3,
    title: 'Deployment Settings',
    subtitle: 'Optional: Connect Vercel and GitHub for one-click deploys.',
    icon: '🌐',
    fields: [
      { key: 'deployUrl',    label: 'Deploy Worker URL',   placeholder: 'https://deploy.your-subdomain.workers.dev' },
      { key: 'vercelToken',  label: 'Vercel API Token',    placeholder: 'your_vercel_token', secret: true },
      { key: 'githubToken',  label: 'GitHub Personal Token', placeholder: 'ghp_...', secret: true },
    ],
  },
  {
    id: 4,
    title: "You're all set!",
    subtitle: 'AetherFlow is ready. Start building something amazing.',
    icon: '✨',
    fields: null,
  },
];

export function OnboardingWizard({ onComplete, handleSaveSettings }) {
  const [step, setStep] = useState(1);
  const [values, setValues] = useState({});

  const current = STEPS.find(s => s.id === step);
  const isLast = step === STEPS.length;

  const handleNext = () => {
    if (isLast) {
      if (handleSaveSettings) handleSaveSettings(values);
      onComplete();
    } else {
      setStep(s => s + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[#0a0f1a] animate-fade-in">
      {/* Aurora background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="aurora-1" />
        <div className="aurora-2" />
      </div>

      <div className="relative w-full max-w-lg mx-4 glass-panel rounded-3xl p-8 border border-slate-700/50 shadow-2xl animate-slide-up">
        {/* Progress dots */}
        <div className="flex justify-center gap-2 mb-8">
          {STEPS.map(s => (
            <div
              key={s.id}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                s.id === step ? 'w-6 bg-indigo-500' : s.id < step ? 'w-3 bg-indigo-500/50' : 'w-3 bg-slate-700'
              }`}
            />
          ))}
        </div>

        {/* Icon */}
        <div className="text-5xl text-center mb-4">{current.icon}</div>
        <h2 className="text-2xl font-bold text-white text-center mb-2">{current.title}</h2>
        <p className="text-slate-400 text-center text-sm mb-6">{current.subtitle}</p>

        {/* Fields */}
        {current.fields && (
          <div className="space-y-4 mb-6">
            {current.fields.map(({ key, label, placeholder, secret }) => (
              <div key={key}>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">{label}</label>
                <input
                  type={secret ? 'password' : 'text'}
                  placeholder={placeholder}
                  value={values[key] || ''}
                  onChange={(e) => setValues(v => ({ ...v, [key]: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-200
                    focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none font-mono"
                />
              </div>
            ))}
          </div>
        )}

        {/* Buttons */}
        <div className="flex gap-3">
          {step > 1 && (
            <button
              onClick={() => setStep(s => s - 1)}
              className="flex-1 py-3 text-sm text-slate-400 bg-slate-800 hover:bg-slate-700 rounded-xl transition font-medium"
            >
              Back
            </button>
          )}
          <button
            onClick={handleNext}
            className="flex-1 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500
              rounded-xl transition shadow-lg shadow-indigo-500/20"
          >
            {isLast ? 'Start Building →' : 'Continue →'}
          </button>
        </div>
        {step === 1 && (
          <button onClick={onComplete} className="w-full mt-3 text-xs text-slate-600 hover:text-slate-400 transition">
            Skip setup (configure later in Settings)
          </button>
        )}
      </div>
    </div>
  );
}
