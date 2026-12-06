<script lang="ts">
    import { untrack } from 'svelte'
    import type { Attachment } from 'svelte/attachments'
    import {
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        HistoryControls,
        ScalingWrapper,
        visualClientRect,
        type GameSession
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type {
        HydratedTexasPacificGameState,
        TexasPacificGameState
    } from '@tabletop/texas-pacific'
    import { TexasPacificGameSession } from '$lib/model/session.svelte'
    import { setGameSession } from '$lib/model/sessionContext.svelte'
    import { railroadsPane, wideTable } from '$lib/utils/tableLayout.svelte.js'
    import { BOARD_WIDTH } from '$lib/utils/boardGeometry.js'
    import {
        BOARD_VIEW,
        PickZoom,
        groundReach,
        pickFocus,
        picksInView,
        restingShown,
        type BoardRect,
        type ViewSize
    } from '$lib/utils/pickFocus.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<TexasPacificGameState, HydratedTexasPacificGameState> } = $props()
    const session = untrack(() => {
        assert(
            gameSession instanceof TexasPacificGameSession,
            'Texas & Pacific needs its own session'
        )
        return gameSession
    })
    setGameSession(session)

    let wrapper = $state<ScalingWrapper>()

    // The wrapper's whole view, as its overlay measures it; it follows a resize and full screen.
    // The ground is drawn only as far as that view can reach.
    let frameWidth = $state(0)
    let frameHeight = $state(0)
    const reach = $derived(
        frameWidth > 0 && frameHeight > 0
            ? groundReach({ width: frameWidth, height: frameHeight })
            : undefined
    )

    function viewOf(frame: HTMLElement): ViewSize {
        return { width: frame.clientWidth, height: frame.clientHeight }
    }

    // The part of the board the frame shows now, in map units, read from where the map is drawn.
    // Measured as drawn: the board sits in the wrapper's CSS zoom, which older Safari leaves out
    // of getBoundingClientRect.
    function shownOf(frame: HTMLElement): BoardRect | undefined {
        const svg = frame.querySelector('svg.board')
        const board = svg ? visualClientRect(svg) : undefined
        if (!board || board.width === 0) {
            return undefined
        }
        const view = visualClientRect(frame)
        const scale = board.width / BOARD_WIDTH
        return {
            x: (view.left - board.left) / scale,
            y: (view.top - board.top) / scale,
            width: view.width / scale,
            height: view.height / scale
        }
    }

    const pickZoom = new PickZoom()
    let restoreView: (() => void) | undefined

    // Whether the map rests where the wrapper lays it out: the whole map fitted, or a phone's
    // cover fit. A zoom to picks or a pan or zoom by hand moves it off; a return puts it back.
    let resting = true

    function movedByHand() {
        resting = false
        pickZoom.moveByHand()
    }

    // How to return to the view as it is now: a view at rest rests again (the frame may have
    // changed size by then); any other view is put back as it was.
    function rememberView(view: ScalingWrapper): () => void {
        if (!resting) {
            return view.captureView()
        }
        return () => {
            view.fitToContent()
            resting = true
        }
    }

    // The map follows a step's picks (building track, taking a ranch): it zooms to the first
    // ones, keeps later ones in view, stops following after a manual pan or zoom, and returns to
    // the view from before the first zoom when the step ends (pickFocus.ts has the rule).
    const followPicks: Attachment<HTMLElement> = (frame) => {
        const step = session.pickStep
        const picks = session.picks
        const view = wrapper
        if (!view) {
            return
        }
        untrack(() => {
            const move = pickZoom.follow({ step, picks })
            if (!move) {
                return
            }
            if (move.kind === 'restore') {
                restoreView?.()
                restoreView = undefined
                return
            }
            const size = viewOf(frame)
            const shown = resting ? restingShown(size) : shownOf(frame)
            if (!shown || size.width <= 0 || size.height <= 0) {
                return
            }
            if (move.kind === 'fit' && move.remember) {
                restoreView = rememberView(view)
            }
            if (move.kind === 'keep-in-view' && picksInView(move.picks, shown)) {
                return
            }
            const focus = pickFocus(move.picks, size, shown)
            if (focus) {
                view.focusRect(focus.rect, { maxScale: focus.maxScale, padding: 0 })
                resting = false
            }
        })
    }
</script>

<div class="tp-table" data-testid="tp-table">
    <DefaultTableLayout
        showEndSidebar={railroadsPane.current}
        phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}
    >
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--tp-ink)]"
                disabledColor="text-[var(--tp-disabled)]"
                borderClass="border-[var(--tp-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--tp-ink)]"
                    disabledColor="text-[var(--tp-disabled)]"
                    borderClass="rounded-[8px] border-2 border-[var(--tp-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--tp-ink)] border border-transparent rounded-[8px] text-[var(--tp-panel)] font-semibold"
                inactiveTabClass="text-[var(--tp-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--tp-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--tp-muted)]"
                        messageTextColor="text-[var(--tp-ink)]"
                        composerTextColor="text-[var(--tp-ink)]"
                        messageHoverColor="hover:bg-[var(--tp-hover-tint)]"
                        bgColor="bg-[var(--tp-panel)]"
                        inputBgColor="bg-[var(--tp-panel)]"
                        inputBorderColor="border-[var(--tp-line)]"
                        borderColor="border-[var(--tp-line)]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            <div class="table-column">
                <div class="shrink-0">
                    <Header />
                </div>
                <div class="play">
                    <div class="action-area" data-testid="action-area">
                        <ActionArea />
                    </div>
                    <div class="board-frame" data-testid="board-frame" {@attach followPicks}>
                        <ScalingWrapper
                            bind:this={wrapper}
                            justify="center"
                            controls={wideTable.current ? 'top-left' : 'bottom-left'}
                            insetTop={BOARD_VIEW.insetTop}
                            maxScale={BOARD_VIEW.maxScale}
                            maxFitScale={BOARD_VIEW.maxFitScale}
                            coverBelowScale={BOARD_VIEW.coverBelowScale}
                            renderAtViewScale
                            expandable
                            onManualViewChange={movedByHand}
                        >
                            <Board {reach} />
                            {#snippet overlay()}
                                <div
                                    class="frame-measure"
                                    aria-hidden="true"
                                    bind:clientWidth={frameWidth}
                                    bind:clientHeight={frameHeight}
                                ></div>
                            {/snippet}
                        </ScalingWrapper>
                    </div>
                </div>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .tp-table {
        background-color: var(--tp-table);
        color: var(--tp-ink);
    }

    /* The wrapper's view, measured; it shows nothing and takes no pointer. */
    .frame-measure {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .table-column {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
    }

    .play {
        container-type: inline-size;
        display: flex;
        flex: 1;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
        overflow-y: auto;
        padding-bottom: 8px;
    }

    /* One band and one row, full width, in line with the map's frame. */
    .action-area {
        flex-shrink: 0;
        overflow: hidden;
        margin: 0 8px;
        border: 1.5px solid var(--tp-ink);
        border-radius: var(--tp-radius);
        background: var(--tp-panel);
    }

    /* The map's frame: a plain clipped area with rounded corners, no line or ring round it; the
       ground fills it to its edges. It takes the height left. */
    .board-frame {
        position: relative;
        flex: 1 1 auto;
        min-height: 320px;
        margin: 8px 8px 0;
        overflow: hidden;
        border-radius: var(--tp-radius);
        background: var(--tp-ground);
    }

    @media (max-width: 639px) {
        .action-area {
            margin: 0 6px;
        }

        /* A fixed height from the platform's own layout: the screen less the app shell, the
           table's top padding, the history strip and room for the header and the action box. */
        .board-frame {
            flex: 0 0 auto;
            height: max(
                50dvh,
                calc(100dvh - var(--app-shell-height, 0px) - var(--table-top-padding, 0px) - 204px)
            );
            min-height: 0;
            margin: 6px 6px 0;
        }
    }
</style>
