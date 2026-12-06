<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()
</script>

<!-- Contract, Animation: the screen the table's motion is measured against; the table is drawn
     while it is. It shows nothing, takes no press and says nothing to assistive technology. -->
<div class="motion-layer" aria-hidden="true" {@attach gameSession.motion.attachLayer}></div>

<style>
    .motion-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
    }
</style>
