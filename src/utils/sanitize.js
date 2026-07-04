import DOMPurify from 'dompurify';

/**
 * Clean potentially unsafe HTML content.
 * Uses DOMPurify to strip dangerous tags/attributes.
 * Returns a safe string that can be used with dangerouslySetInnerHTML.
 */
export function sanitizeHtml(unsafeHtml) {
  if (typeof unsafeHtml !== 'string') return '';
  return DOMPurify.sanitize(unsafeHtml, { ADD_ATTR: ['target', 'rel'] });
}
