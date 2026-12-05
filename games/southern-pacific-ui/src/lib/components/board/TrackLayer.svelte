<script lang="ts">
    import { SP_MAP } from '@tabletop/southern-pacific'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import LinkBox from './LinkBox.svelte'
    import LinkLine from './LinkLine.svelte'

    const gameSession = getGameSession()
</script>

<!-- Every link's line, then every box over the lines, so no line crosses a box. -->
<g class="track" pointer-events="none">
    {#each SP_MAP.links as link (link.id)}
        <LinkLine linkId={link.id} owner={gameSession.linkOwners.get(link.id)} />
    {/each}
    {#each SP_MAP.links as link (link.id)}
        <LinkBox linkId={link.id} owner={gameSession.linkOwners.get(link.id)} />
    {/each}
</g>
