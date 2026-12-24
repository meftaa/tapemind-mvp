// No Google photo is requested. Segment graphemes so Bengali initials keep their marks.
export function initials(name,email=''){
  const words=(name?.trim()||email.split('@')[0]||'T').split(/\s+/u);
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  const first=word=>segmenter?segmenter.segment(word)[Symbol.iterator]().next().value.segment:Array.from(word)[0];
  return (first(words[0])+(words.length>1?first(words.at(-1)):'')).toUpperCase();
}

// The origin review and written approval are both outstanding. No runtime switch.
export const walletPreview=!import.meta.env?.PUBLIC_DEMO && globalThis.location?.protocol==='http:' &&
  ['localhost','127.0.0.1'].includes(location.hostname);
