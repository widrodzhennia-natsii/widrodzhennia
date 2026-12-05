/// <reference types="vite/client" />

declare module 'virtual:nush-grade-index' {
  const gradeIndex: Record<string, Record<string, number>>;
  export default gradeIndex;
}

declare module 'virtual:nush-grade-*' {
  const gradeFiles: Record<string, string>;
  export default gradeFiles;
}
