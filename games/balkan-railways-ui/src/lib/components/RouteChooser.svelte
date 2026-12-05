<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import { Floater } from '@tabletop/frontend-components'
    import type { Railway } from '@tabletop/balkan-railways'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import SeatChip from './SeatChip.svelte'

    // Beside a hex where two or more railways that may come next meet: one button a railway, its
    // owner's chip and name. Focus moves in and stays in; Escape or a tap anywhere else closes it
    // (the browser's own light dismiss); focus then returns to the hex. When the pick took the
    // hex out of the route's reach, focus goes to the first hex still in reach, or to the map
    // itself when none is left, without moving the board.
    const gameSession = getGameSession()

    const choice = $derived(gameSession.routeChoice)

    function buttonsOf(group: HTMLElement): HTMLButtonElement[] {
        return [...group.querySelectorAll('button')]
    }

    function focusable(element: Element | null): SVGElement | HTMLElement | null {
        return element instanceof SVGElement || element instanceof HTMLElement ? element : null
    }

    const holdFocus: Attachment<HTMLElement> = (group) => {
        const document = group.ownerDocument
        const opener = document.activeElement
        const hexId = gameSession.routeChoice?.hexId
        // The popover opens once the floater has placed it, a frame later; focus moves in then.
        const frame = requestAnimationFrame(() => buttonsOf(group)[0]?.focus())
        return () => {
            cancelAnimationFrame(frame)
            const hex = hexId ? document.querySelector(`[data-route-hex="${hexId}"]`) : null
            const back = focusable(hex ?? (opener?.isConnected ? opener : null))
            if (back) {
                back.focus()
                return
            }
            const map = focusable(
                document.querySelector('[data-route-hex]') ?? document.querySelector('[data-map]')
            )
            map?.focus({ preventScroll: true })
        }
    }

    function onKey(event: KeyboardEvent) {
        if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            gameSession.closeRouteChooser()
            return
        }
        if (event.key !== 'Tab' || !(event.currentTarget instanceof HTMLElement)) {
            return
        }
        const buttons = buttonsOf(event.currentTarget)
        const at = buttons.findIndex((button) => button === event.target)
        const next = (at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length
        event.preventDefault()
        buttons[next]?.focus()
    }

    function choose(railway: Railway) {
        gameSession.chooseRouteRailway(railway)
    }
</script>

{#if choice}
    <Floater
        reference={`[data-route-hex="${choice.hexId}"]`}
        placement="right"
        offset={6}
        trigger="auto"
        onClose={() => gameSession.closeRouteChooser()}
    >
        <div
            class="chooser"
            role="dialog"
            aria-label="Choose a railway"
            tabindex="-1"
            data-route-chooser
            {@attach holdFocus}
            onkeydown={onKey}
        >
            {#each choice.railways as railway (railway.playerId)}
                <button
                    type="button"
                    class="railway"
                    disabled={!gameSession.canAct}
                    aria-label="{gameSession.getPlayerName(railway.playerId)}'s railway"
                    onclick={() => choose(railway)}
                >
                    <SeatChip playerId={railway.playerId} size={20} named={false} />
                    <span class="name">{gameSession.getPlayerName(railway.playerId)}</span>
                </button>
            {/each}
        </div>
    </Floater>
{/if}

<style>
    .chooser {
        display: flex;
        flex-direction: column;
        gap: 5px;
        padding: 6px;
        border: 1.5px solid var(--br-ink);
        border-radius: 9px;
        background: var(--br-panel);
        color: var(--br-ink);
        font-family: var(--br-font-ui);
    }

    .railway {
        display: flex;
        max-width: 12rem;
        align-items: center;
        gap: 7px;
        min-height: 36px;
        padding: 3px 12px 3px 6px;
        border: 2.5px solid var(--br-gold);
        border-radius: 7px;
        background: var(--br-gold-fill);
        font-weight: 700;
    }

    .railway:disabled {
        border-color: var(--br-disabled-line);
        background: var(--br-disabled-fill);
        color: var(--br-disabled);
    }

    .railway:focus-visible {
        outline: 2px solid var(--br-ink);
        outline-offset: 2px;
    }

    .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
