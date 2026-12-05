<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Locomotive from './Locomotive.svelte'
    import SeatChip from './SeatChip.svelte'

    const gameSession = getGameSession()
    const motion = gameSession.motion
</script>

<!-- Contract, Animation transients: what travels over the table while a change plays, each piece
     drawn centred on its spot and moved by the state-change animator. It takes no press and says
     nothing to assistive technology, as the table it lands on says it. -->
<div class="motion-layer" aria-hidden="true" {@attach motion.attachLayer}>
    {#each motion.flyers as flyer (flyer.key)}
        <div
            class="flyer {flyer.kind}"
            style:transform={`translate(${flyer.at.x}px, ${flyer.at.y}px) translate(-50%, -50%)`}
            style:opacity="0"
            {@attach motion.target(flyer.key)}
        >
            {#if flyer.kind === 'figure'}
                {flyer.text}
            {:else if flyer.kind === 'locomotive'}
                <Locomotive label="" />
            {:else}
                <SeatChip playerId={flyer.playerId} small />
                <span>{flyer.text}</span>
            {/if}
        </div>
    {/each}
</div>

<style>
    .motion-layer {
        position: fixed;
        z-index: 40;
        inset: 0;
        pointer-events: none;
    }

    .flyer {
        position: absolute;
        top: 0;
        left: 0;
        white-space: nowrap;
        will-change: transform, opacity;
    }

    .figure {
        padding: 1px 7px;
        border: 1.5px solid var(--cm-ink);
        border-radius: 999px;
        background: var(--cm-panel);
        color: var(--cm-scored);
        font-size: 14px;
        font-weight: 800;
    }

    .claim {
        display: flex;
        gap: 5px;
        align-items: center;
        padding: 3px 8px;
        border: 1.5px solid var(--cm-ink);
        border-radius: 6px;
        background: var(--cm-panel);
        color: var(--cm-ink);
        font-size: 13px;
        font-weight: 700;
    }
</style>
