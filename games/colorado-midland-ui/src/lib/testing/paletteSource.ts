import appCss from '../../app.css?raw'

export { appCss }

/** The title's palette: every `--cm-*` token `src/app.css` declares on `:root`, by name. */
export function declaredTokens(): Map<string, string> {
    const block = /^:root \{([^}]*)\}/m.exec(appCss)
    if (!block) {
        throw new Error('src/app.css declares no palette')
    }
    return new Map(
        [...block[1].matchAll(/^\s*--(cm-[a-z-]+):\s*([^;]+);/gm)].map(([, name, value]) => [
            name,
            value.trim()
        ])
    )
}

/** The value of a declared colour token. */
export function token(name: string): string {
    const value = declaredTokens().get(name)
    if (value === undefined) {
        throw new Error(`src/app.css declares no --${name}`)
    }
    return value
}
