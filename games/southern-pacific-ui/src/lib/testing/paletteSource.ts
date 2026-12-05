import appCss from '../../app.css?raw'

/** The title's palette: every `--sp-*` token `src/app.css` declares on `:root`, by name. */
export function declaredTokens(): Map<string, string> {
    const block = /^:root \{([^}]*)\}/m.exec(appCss)
    if (!block) {
        throw new Error('src/app.css declares no palette')
    }
    return new Map(
        [...block[1].matchAll(/^\s*--(sp-[a-z0-9-]+):\s*([^;]+);/gm)].map(([, name, value]) => [
            name,
            value.trim()
        ])
    )
}
