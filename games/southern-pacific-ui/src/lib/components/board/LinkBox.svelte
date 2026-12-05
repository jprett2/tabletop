<script lang="ts">
    import { visualClientRect } from '@tabletop/frontend-components'
    import type { RailroadId } from '@tabletop/southern-pacific'
    import { linkBoxKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOX_SIZE, CUBE_SIZE, linkMidpoint } from '$lib/utils/boardLayout.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

    // A box drawn again over the dim is not the one the motion moves.
    let {
        linkId,
        owner,
        redrawn = false
    }: { linkId: string; owner: RailroadId | undefined; redrawn?: boolean } = $props()

    const gameSession = getGameSession()

    const middle = $derived(linkMidpoint(linkId))
    const size = $derived(owner ? CUBE_SIZE : BOX_SIZE)
</script>

<!-- The link's box at its middle: empty and white while free, its railroad's cube once owned. -->
<rect
    class="link-box"
    x={middle.x - size / 2}
    y={middle.y - size / 2}
    width={size}
    height={size}
    rx="2"
    fill={owner ? RAILROAD_STYLE[owner].fill : 'var(--sp-box)'}
    stroke={owner ? 'var(--sp-cube-edge)' : 'var(--sp-box-edge)'}
    stroke-width={owner ? 1.3 : 1.2}
    {@attach !redrawn && gameSession.motion.target(linkBoxKey(linkId), visualClientRect)}
></rect>

<style>
    /* A cube drops and pops about its own middle (Animation plan). */
    .link-box {
        transform-box: fill-box;
        transform-origin: center;
    }
</style>
