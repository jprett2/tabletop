<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()
</script>

<!-- For everyone but the player acting: who the table waits for. -->
{#if gameSession.waitingFor}
    <div class="band">{gameSession.waitingFor} to act</div>
    <div class="row"><span class="hint">Waiting for {gameSession.waitingFor}</span></div>
{/if}

<style>
    .band {
        min-height: 36px;
        padding: 7px 12px;
        background: var(--sn-band);
        color: var(--sn-on-band);
        font-size: 16px;
        font-weight: 700;
        overflow-wrap: anywhere;
    }

    .row {
        display: flex;
        align-items: center;
        min-height: 54px;
        padding: 9px 12px;
    }

    .hint {
        color: var(--sn-muted);
        font-style: italic;
        overflow-wrap: anywhere;
    }

    @media (width < 40rem) {
        .band {
            padding: 6px 10px;
            font-size: 15px;
        }

        .row {
            min-height: 46px;
            padding: 6px 10px;
        }
    }
</style>
