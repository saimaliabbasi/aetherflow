export function sanitizeGeneratedCode(code) {
  if (typeof code !== 'string') return '';
  return code
    .replace(/window\.parent/g, 'undefined')
    .replace(/window\.top/g, 'undefined')
    .replace(/window\.opener/g, 'undefined')
    .replace(/document\.cookie/g, '""')
    .replace(/localStorage/g, '({})')
    .replace(/sessionStorage/g, '({})')
    .replace(/indexedDB/g, 'undefined')
    .replace(/navigator\.sendBeacon/g, 'undefined')
    .replace(/XMLHttpRequest/g, 'undefined');
}
