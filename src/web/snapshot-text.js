// Display only. Never translate the keys in stored or exported evidence.
const labels={
  chainId:'চেইন আইডি',block:'ব্লক',hash:'হ্যাশ',observedAt:'পর্যবেক্ষণের সময়',
  processor:'প্রসেসর',implementation:'বাস্তবায়ন',factoryPinMatches:'ফ্যাক্টরির নির্ধারিত সংস্করণ মিলেছে',
  sealed:'সিল করা হয়েছে',cpuCount:'প্রসেসরের সংখ্যা',nextId:'পরবর্তী আইডি',rows:'সারি',
  id:'আইডি',inputs:'ইনপুট',outputs:'আউটপুট',state:'অবস্থা',gates:'গেট',digest:'সারসংক্ষেপ হ্যাশ',
  unavailable:'অনুপলব্ধ',indexed:'সূচিভুক্ত',watched:'পর্যবেক্ষণাধীন',changes:'পরিবর্তন'
};
export function snapshotText(data,locale){
  function translate(value){
    if(typeof value==='boolean')return value?'হ্যাঁ':'না';
    if(Array.isArray(value))return value.map(translate);
    if(value&&typeof value==='object')return Object.fromEntries(
      Object.entries(value).map(([k,v])=>[labels[k]??k,translate(v)]));
    return value;
  }
  return JSON.stringify(locale==='bn'?translate(data):data,null,2);
}
