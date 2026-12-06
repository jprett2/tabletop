<script lang="ts">
    import type { Snippet } from 'svelte'
    import type { RailroadId } from '@tabletop/texas-pacific'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

    // The action box's band: dark slate for a plain prompt, the railroad's colour while that
    // railroad is in play. `kind` is set in small capitals after the title; `aside` sits at the
    // right.
    let {
        title,
        kind = undefined,
        aside = undefined,
        railroadId = undefined,
        children = undefined
    }: {
        title: string
        kind?: string
        aside?: string
        railroadId?: RailroadId
        children?: Snippet
    } = $props()

    const style = $derived(railroadId ? RAILROAD_STYLE[railroadId] : undefined)
</script>

<div
    class="band"
    data-testid="band"
    style:background={style?.fill ?? 'var(--tp-band)'}
    style:color={style?.text ?? 'var(--tp-on-band)'}
>
    <span class="title">{title}</span>
    {#if kind}
        <span class="kind">{kind}</span>
    {/if}
    {@render children?.()}
    {#if aside}
        <span class="aside">{aside}</span>
    {/if}
</div>

<style>
    /* One line where it fits; a part that does not fit moves to the next line whole, and only a
       title too long for a line of its own breaks. */
    .band {
        display: flex;
        flex-wrap: wrap;
        gap: 0 10px;
        align-items: baseline;
        min-height: 34px;
        padding: 6px 12px;
        font-size: 16px;
        font-weight: 700;
    }

    .title {
        min-width: 0;
        overflow-wrap: anywhere;
    }

    .kind {
        overflow: hidden;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.07em;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .aside {
        margin-left: auto;
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
    }

    @media (max-width: 639px) {
        .band {
            min-height: 32px;
            padding: 5px 10px;
            font-size: 15px;
        }

        .kind {
            font-size: 11px;
        }
    }
</style>
