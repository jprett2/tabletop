<script lang="ts">
    import type { HistoryLine } from '$lib/utils/history.js'
    import { RAILROAD_STYLE } from '$lib/utils/style.js'

    // One line of history: its words, each railroad with its cube, what cities gained in bold.
    let { line }: { line: HistoryLine } = $props()
</script>

{#each line.parts as part, index (index)}
    {#if part.kind === 'railroad'}
        {@const style = RAILROAD_STYLE[part.railroadId]}
        <span class="railroad"
            ><span class="cube" style:--fill={style.fill} aria-hidden="true"
            ></span>{style.name}</span
        >
    {:else if part.kind === 'gain'}
        <b>{part.text}</b>
    {:else}
        {part.text}
    {/if}
{/each}

<style>
    .railroad {
        white-space: nowrap;
    }

    .cube {
        display: inline-block;
        width: 11px;
        height: 11px;
        margin: 0 4px 0 1px;
        border: 1px solid var(--sn-ink);
        border-radius: 2px;
        background: var(--fill);
        vertical-align: -1px;
    }

    b {
        font-weight: 800;
    }
</style>
