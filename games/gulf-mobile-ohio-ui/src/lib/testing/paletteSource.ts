import appCss from '../../app.css?raw'

export { appCss }

/** The title's palette: every `--gmo-*` colour token `src/app.css` declares on `:root`, by name. */
export function declaredTokens(): Map<string, string> {
    const block = /^:root \{([^}]*)\}/m.exec(appCss)
    if (!block) {
        throw new Error('src/app.css declares no palette')
    }
    return new Map(
        [...block[1].matchAll(/^\s*--(gmo-[a-z-]+):\s*(#[0-9a-f]{6});/gm)].map(
            ([, name, value]) => [name, value.trim()]
        )
    )
}

/** The value of a declared colour token. */
export function token(name: string): string {
    const value = declaredTokens().get(name)
    if (value === undefined) {
        throw new Error(`src/app.css declares no colour --${name}`)
    }
    return value
}
