<script lang="ts">
    import { Floater } from '@tabletop/frontend-components'
    import type { RailroadId } from '@tabletop/colorado-midland'
    import { RAILROAD_STYLE } from '$lib/utils/style.js'

    // The popup beside a hex several railroads may enter: one cube button per railroad, no words;
    // each button's accessible name is the railroad's. It opens on the side of the hex with more
    // room.
    let {
        railroadIds,
        reference,
        side,
        disabled,
        onChoose
    }: {
        railroadIds: readonly RailroadId[]
        reference: string
        side: 'left' | 'right'
        disabled: boolean
        onChoose: (railroadId: RailroadId) => void
    } = $props()
</script>

<Floater {reference} placement={side} offset={8} trigger="manual">
    <div class="popup" role="group" aria-label="Railroad" data-railroad-choice>
        {#each railroadIds as railroadId (railroadId)}
            <button
                type="button"
                class="choice"
                aria-label={RAILROAD_STYLE[railroadId].name}
                {disabled}
                onclick={() => onChoose(railroadId)}
            >
                <span class="cube" style:--fill={RAILROAD_STYLE[railroadId].fill}></span>
            </button>
        {/each}
    </div>
</Floater>

<style>
    .popup {
        display: flex;
        gap: 6px;
        padding: 6px;
        border: 1px solid var(--cm-line);
        border-radius: 10px;
        background: var(--cm-panel);
    }

    .choice {
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        border: 1.5px solid var(--cm-line);
        border-radius: 8px;
        background: var(--cm-panel);
    }

    .choice:hover:enabled {
        border-color: var(--cm-ink);
    }

    .choice:focus-visible {
        outline: 2px solid var(--cm-ink);
    }

    .cube {
        width: 26px;
        height: 26px;
        border: 1.5px solid var(--cm-ink);
        border-radius: 3px;
        background: var(--fill);
    }

    @media (width < 40rem) {
        .choice {
            width: 54px;
            height: 54px;
        }

        .cube {
            width: 30px;
            height: 30px;
        }
    }
</style>
