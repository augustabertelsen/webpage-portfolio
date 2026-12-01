// Every image in src/assets/backgrounds/ -> { 'file-name.png': '/url/...' }
// (Vite finds them at build time, so I just refer to them by file name in config.js.)
export const imageUrls = Object.fromEntries(
  Object.entries(
    import.meta.glob('../../assets/backgrounds/*.{png,jpg,webp}', { eager: true, import: 'default', query: '?url' }),
  ).map(([path, url]) => [path.split('/').pop(), url]),
);
