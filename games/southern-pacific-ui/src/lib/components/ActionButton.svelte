<script lang="ts">
    import type { Snippet } from 'svelte'
    import type { RailroadId } from '@tabletop/southern-pacific'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

    let {
        onclick,
        disabled,
        railroadId = undefined,
        children
    }: {
        onclick: () => void
        disabled: boolean
        railroadId?: RailroadId
        children: Snippet
    } = $props()

    const style = $derived(railroadId ? RAILROAD_STYLE[railroadId] : undefined)
</script>

<!-- A solid choice: plain, or filled in a railroad's colour for a railroad choice. -->
<button
    type="button"
    class="action"
    class:filled={style !== undefined}
    style:background={style?.fill}
    style:color={style?.text}
    {disabled}
    {onclick}>{@render children()}</button
>

<style>
    .action {
        display: inline-flex;
        flex: none;
        gap: 7px;
        align-items: center;
        min-height: 36px;
        padding: 5px 13px;
        border: 1.6px solid var(--sp-ink);
        border-radius: 7px;
        background: var(--sp-panel);
        color: var(--sp-ink);
        font-weight: 600;
        white-space: nowrap;
    }

    .action.filled {
        border-color: var(--sp-cube-edge);
    }

    .action:enabled:hover {
        box-shadow: 0 0 0 1px var(--sp-ink);
    }

    /* On a phone a little tighter, so a sale's or the dividends' line holds its buttons. */
    @media (width < 40rem) {
        .action {
            padding: 5px 9px;
            font-size: 14px;
        }
    }

    .action:disabled {
        border-color: var(--sp-button-off-edge);
        background: var(--sp-button-off);
        color: var(--sp-muted);
        cursor: default;
    }
</style>
