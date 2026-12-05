<script lang="ts">
    import type { Snippet } from 'svelte'
    import type { BandView } from '$lib/model/session.svelte.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import BullMarketCardMark from './BullMarketCardMark.svelte'

    // On a phone a step may give the band a second line in place of its aside (an auction's
    // tokens).
    let { band, phoneLine = undefined }: { band: BandView; phoneLine?: Snippet } = $props()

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
        <span class="aside" class:desktop-only={phoneLine !== undefined}
            >{#if band.bullMarketCard}<BullMarketCardMark width={18} />{/if}{band.aside}</span
        >
    {/if}
    {#if phoneLine}
        <span class="phone-line">{@render phoneLine()}</span>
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
        display: inline-flex;
        flex: none;
        gap: 6px;
        align-items: center;
        margin-left: auto;
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
    }

    .phone-line {
        display: none;
    }

    @media (width < 40rem) {
        .phone-line {
            display: flex;
            width: 100%;
        }

        .desktop-only {
            display: none;
        }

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
