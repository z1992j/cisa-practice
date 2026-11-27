/** React Router basename for a Vite `base`. Root deployments stay unprefixed. */
export function routerBasename(baseUrl: string): string | undefined {
  const trimmed = baseUrl.replace(/\/$/, '')
  if (trimmed === '' || trimmed === '/') return undefined
  return trimmed
}

export const pagesBaseUrl = import.meta.env.BASE_URL
