<script lang="ts">
    import { untrack } from 'svelte'
    import type { Attachment } from 'svelte/attachments'
    import { MediaQuery } from 'svelte/reactivity'
    import {
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        HistoryControls,
        ScalingWrapper,
        type GameSession
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type {
        BalkanRailwaysGameState,
        HydratedBalkanRailwaysGameState
    } from '@tabletop/balkan-railways'
    import { BalkanRailwaysGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import PlayersPanel from './PlayersPanel.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState> } =
        $props()
    const session = untrack(() => {
        assert(
            gameSession instanceof BalkanRailwaysGameSession,
            'Balkan Railways needs its own session'
        )
        return gameSession
    })
    setGameSession(session)

    // The zoom and full-screen controls sit at the map's top left, and at its foot on a phone.
    const phone = new MediaQuery('(width < 40rem)')

    // Full screen is the wrapper's dialog becoming modal; the turn controls then come inside it,
    // so every action stays in reach.
    let expanded = $state(false)
    const watchExpansion: Attachment<HTMLElement> = (node) => {
        const dialog = node.closest('dialog')
        if (!dialog) return
        const read = () => {
            expanded = dialog.matches(':modal')
        }
        const observer = new MutationObserver(read)
        observer.observe(dialog, { attributes: true, attributeFilter: ['role'] })
        read()
        return () => observer.disconnect()
    }
</script>

<div class="br-table" data-testid="balkan-railways-table">
    <DefaultTableLayout phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}>
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--br-ink)]"
                disabledColor="text-[var(--br-disabled)]"
                borderClass="border-[var(--br-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--br-ink)]"
                    disabledColor="text-[var(--br-disabled)]"
                    borderClass="rounded-[8px] border-2 border-[var(--br-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--br-ink)] border border-transparent rounded-[8px] text-[var(--br-panel)] font-semibold"
                inactiveTabClass="text-[var(--br-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--br-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--br-muted)]"
                        messageTextColor="text-[var(--br-ink)]"
                        composerTextColor="text-[var(--br-ink)]"
                        messageHoverColor="hover:bg-[var(--br-hover-tint)]"
                        bgColor="bg-[var(--br-panel)]"
                        inputBgColor="bg-[var(--br-panel)]"
                        inputBorderColor="border-[var(--br-line)]"
                        borderColor="border-[var(--br-line)]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            <div class="column">
                <div class="shrink-0">
                    <Header />
                    <div class="action-area">
                        <ActionArea />
                    </div>
                </div>
                <div class="board-frame">
                    <ScalingWrapper
                        justify="center"
                        controls={phone.current ? 'bottom-left' : 'top-left'}
                        maxScale={3}
                        renderAtViewScale
                        expandable
                    >
                        <Board />
                        {#snippet toolbar()}
                            <div {@attach watchExpansion}>
                                {#if expanded}
                                    <div class="full-screen-controls">
                                        <Header />
                                        <div class="action-area">
                                            <ActionArea />
                                        </div>
                                    </div>
                                {/if}
                            </div>
                        {/snippet}
                    </ScalingWrapper>
                </div>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .br-table {
        height: 100%;
        background: var(--br-table);
        color: var(--br-ink);
        font-family: var(--br-font-ui);
    }

    .column {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        padding: 0 8px 8px;
    }

    /* One band and one row, the column's full width. */
    .action-area {
        overflow: hidden;
        border: 1.5px solid var(--br-ink);
        border-radius: 10px;
        background: var(--br-panel);
    }

    /* In full screen the turn controls sit above the map. */
    .full-screen-controls {
        padding: 0 8px 8px;
        background: var(--br-table);
    }

    /* A plain clipped area with rounded corners; the map takes the height left. */
    .board-frame {
        position: relative;
        flex: 1;
        min-width: 0;
        min-height: 0;
        margin-top: 8px;
        overflow: hidden;
        border-radius: var(--br-radius);
        background: var(--br-ground);
    }

    /* On a phone the column stacks and scrolls: the action box, then the map at a fixed height. */
    @media (width < 40rem) {
        .column {
            overflow-y: auto;
            padding: 0 6px 8px;
        }

        .board-frame {
            flex: none;
            height: 520px;
            margin-top: 6px;
        }
    }
</style>
