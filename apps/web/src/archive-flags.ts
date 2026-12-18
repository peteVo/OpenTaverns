export const archiveEnabled =
  import.meta.env.VITE_DISABLE_ARCHIVE !== '1' &&
  import.meta.env.VITE_DISABLE_HISTORY !== '1';
