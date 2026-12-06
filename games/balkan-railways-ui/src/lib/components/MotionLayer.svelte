<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()
    const motion = gameSession.motion
</script>

<!-- Contract, Animation transients: what travels over the table while a change plays, each piece
     drawn centred on its spot, unseen until the state-change animator moves it. It takes no press
     and says nothing to assistive technology, as the table it lands on says it. -->
<div class="motion-layer" aria-hidden="true" {@attach motion.attachLayer}>
    {#each motion.flyers as flyer (flyer.key)}
        <div
            class="flyer"
            style:transform={`translate(${flyer.at.x}px, ${flyer.at.y}px) translate(-50%, -50%)`}
            style:opacity="0"
            {@attach motion.target(flyer.key)}
        >
            {flyer.text}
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
        padding: 1px 7px;
        border: 1.5px solid var(--br-ink);
        border-radius: 999px;
        background: var(--br-panel);
        color: var(--br-ink);
        font-size: 14px;
        font-weight: 800;
        white-space: nowrap;
        will-change: transform, opacity;
    }
</style>
