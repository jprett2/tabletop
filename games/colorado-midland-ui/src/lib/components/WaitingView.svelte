<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()
</script>

<!-- For everyone but the player acting: who the table waits for, and on what. -->
<div class="waiting">
    <div class="band">{gameSession.waitingLine}</div>
</div>

<style>
    .band {
        min-height: 36px;
        padding: 7px 12px;
        background: var(--cm-band);
        color: var(--cm-on-band);
        font-size: 16px;
        font-weight: 700;
    }

    @media (width < 40rem) {
        .band {
            padding: 6px 10px;
            font-size: 15px;
        }
    }
</style>
