/** Vite's `?inline` CSS imports — the stylesheet's text as a string. */
declare module "*.css?inline" {
  const css: string;
  export default css;
}

/** A font as a `data:` address. */
declare module "*.woff2?inline" {
  const address: string;
  export default address;
}
