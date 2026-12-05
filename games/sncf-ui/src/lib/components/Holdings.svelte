<script lang="ts">
    import type { RailroadId } from '@tabletop/sncf'
    import { RAILROAD_ORDER, RAILROAD_STYLE } from '$lib/utils/style.js'

    // A seat's holdings in one row: each colour's cube and count, every colour in railroad order
    // with the ones not held muted (the row never changes shape), or only the held ones when `held`.
    let {
        holdings,
        held = false,
        label
    }: { holdings: Readonly<Record<RailroadId, number>>; held?: boolean; label: string } = $props()

    const shown = $derived(RAILROAD_ORDER.filter((railroadId) => !held || holdings[railroadId] > 0))
</script>

<ul class="holdings" aria-label={label}>
    {#each shown as railroadId (railroadId)}
        {@const style = RAILROAD_STYLE[railroadId]}
        <li class:zero={holdings[railroadId] === 0}>
            <span class="cube" style:--fill={style.fill} aria-hidden="true"></span>
            <span class="sr-only">{style.name}</span>
            <b>{holdings[railroadId]}</b>
        </li>
    {/each}
</ul>

<style>
    .holdings {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    li {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 13px;
    }

    b {
        font-weight: 800;
    }

    .zero b {
        color: var(--sn-muted);
        font-weight: 600;
    }

    .cube {
        display: inline-block;
        flex: none;
        width: 11px;
        height: 11px;
        border: 1px solid var(--sn-ink);
        border-radius: 2px;
        background: var(--fill);
    }
</style>
