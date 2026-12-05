<script lang="ts">
    import type { BandView } from '$lib/model/session.svelte.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

    let { band }: { band: BandView } = $props()

    const style = $derived(band.railroadId ? RAILROAD_STYLE[band.railroadId] : undefined)
</script>

<!-- The prompt: slate for a plain step, the railroad's colour while one is in play. -->
<div
    class="band"
    style:background={style?.fill ?? 'var(--sp-prompt)'}
    style:color={style?.text ?? 'var(--sp-on-prompt)'}
>
    <span class="title">{band.title}</span>
    {#if band.aside}
        <span class="aside">{band.aside}</span>
    {/if}
</div>

<style>
    .band {
        display: flex;
        flex: none;
        gap: 12px;
        align-items: center;
        min-height: 34px;
        padding: 6px 12px;
        font-size: 16px;
        font-weight: 700;
    }

    .title {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .aside {
        flex: none;
        margin-left: auto;
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
    }

    @media (max-width: 639px) {
        .band {
            flex-wrap: wrap;
            row-gap: 2px;
            padding: 6px 10px;
            font-size: 15px;
        }

        .title {
            white-space: normal;
        }

        .aside {
            width: 100%;
            margin-left: 0;
            white-space: normal;
        }
    }
</style>
