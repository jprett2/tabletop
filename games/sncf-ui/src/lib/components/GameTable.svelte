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
        visualClientRect,
        type GameSession
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { HydratedSncfGameState, SncfProjectedState } from '@tabletop/sncf'
    import { SncfGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import MyShares from './MyShares.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import PointsStrip from './PointsStrip.svelte'
    import RailroadsPanel from './RailroadsPanel.svelte'
    import StatusBlock from './StatusBlock.svelte'
    import { railroadsPane } from '$lib/utils/tableLayout.svelte.js'
    import {
        BOARD_VIEW,
        PickZoom,
        pickFocus,
        picksInView,
        restingFocus,
        restingShown,
        type BoardRect,
        type ViewSize
    } from '$lib/utils/pickFocus.js'

    let { gameSession }: { gameSession: GameSession<SncfProjectedState, HydratedSncfGameState> } =
        $props()
    const session = untrack(() => {
        assert(gameSession instanceof SncfGameSession, 'SNCF needs its own session')
        return gameSession
    })
    setGameSession(session)

    let wrapper = $state<ScalingWrapper>()

    // The zoom and full-screen controls sit at the map's top left, and at its foot on a phone.
    const phone = new MediaQuery('(width < 40rem)')

    // The strip at the frame's top kept clear of the map for the zoom controls: a desktop's only.
    const insetTop = $derived(phone.current ? 0 : BOARD_VIEW.desktopInsetTop)

    // The part of the frame the map shows.
    function viewOf(frame: HTMLElement): ViewSize {
        return { width: frame.clientWidth, height: frame.clientHeight - insetTop }
    }

    // The part of the board the frame shows now, in map units, read from where the map is drawn:
    // measured as drawn, since the board sits in the wrapper's CSS zoom, which older Safari leaves
    // out of getBoundingClientRect.
    function shownOf(frame: HTMLElement): BoardRect | undefined {
        const svg = frame.querySelector('svg.board')
        const board = svg ? visualClientRect(svg) : undefined
        if (!board || board.width === 0) {
            return undefined
        }
        const view = frame.getBoundingClientRect()
        const scale = board.width / session.layout.width
        return {
            x: (view.left - board.left) / scale,
            y: (view.top + insetTop - board.top) / scale,
            width: view.width / scale,
            height: (view.height - insetTop) / scale
        }
    }

    // Full screen is the wrapper's dialog becoming modal; the turn controls then come inside it, so
    // every action stays in reach.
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

    const pickZoom = new PickZoom()
    let restoreView: (() => void) | undefined

    // Whether the map rests where the wrapper lays it out; a zoom to picks or a pan or zoom by hand
    // moves it off, and a return to the rest puts it back.
    let resting = true

    function movedByHand() {
        resting = false
        pickZoom.moveByHand()
    }

    // Puts the map at its rest: the whole map fitted on a desktop frame, and on a phone the board's
    // centre at the resting floor (pickFocus.ts has the rule).
    function rest(view: ScalingWrapper, frame: HTMLElement, animate: boolean) {
        const focus = restingFocus(session.layout, viewOf(frame))
        if (focus) {
            view.focusRect(focus.rect, { maxScale: focus.maxScale, padding: 0, animate })
        } else {
            view.fitToContent({ animate })
        }
        resting = true
    }

    // The view to return to when a build ends: the one measured before its first zoom, or the rest
    // measured from the frame then, never a scale remembered from before the table was laid out.
    function rememberView(view: ScalingWrapper, frame: HTMLElement): () => void {
        if (!resting) {
            return view.captureView()
        }
        return () => rest(view, frame, true)
    }

    // While the map rests, a frame of a new size rests it again, from the first size measured on:
    // a phone's rest is a focus, which the wrapper would otherwise keep at any size.
    const restOnResize: Attachment<HTMLElement> = (frame) => {
        const view = wrapper
        if (!view) {
            return
        }
        let size = ''
        const observer = new ResizeObserver(() => {
            const next = `${frame.clientWidth}x${frame.clientHeight}`
            if (next === size || frame.clientWidth <= 0 || frame.clientHeight <= 0) {
                return
            }
            size = next
            if (resting) {
                rest(view, frame, false)
            }
        })
        observer.observe(frame)
        return () => observer.disconnect()
    }

    // The map follows the picks of a build or a start: it zooms to the first ones, keeps later ones
    // in view, stops following after a manual pan or zoom, and returns to the view from before the
    // first zoom when the build or the start ends (pickFocus.ts has the rule).
    const followPicks: Attachment<HTMLElement> = (frame) => {
        const picking = session.picking
        const picks = session.picks
        const layout = session.layout
        const view = wrapper
        if (!view) {
            return
        }
        untrack(() => {
            const move = pickZoom.follow({ picking, picks })
            if (!move) {
                return
            }
            if (move.kind === 'restore') {
                restoreView?.()
                restoreView = undefined
                return
            }
            const size = viewOf(frame)
            const shown = resting ? restingShown(layout, size) : shownOf(frame)
            if (!shown || size.width <= 0 || size.height <= 0) {
                return
            }
            if (move.kind === 'fit' && move.remember) {
                restoreView = rememberView(view, frame)
            }
            if (move.kind === 'keep-in-view' && picksInView(layout, move.picks, shown)) {
                return
            }
            const focus = pickFocus(layout, move.picks, size, shown)
            if (focus) {
                view.focusRect(focus.rect, { maxScale: focus.maxScale, padding: 0 })
                resting = false
            }
        })
    }
</script>

<div class="sn-table" data-testid="sncf-table">
    <!-- On a phone the railroads' pane peeks in beside the game column like the sidebar, each 5 vw,
         so the game column keeps 90 vw, and one swipe turns one column. -->
    <DefaultTableLayout
        showEndSidebar={railroadsPane.current}
        phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}
    >
        {#snippet endContent()}
            <div class="end-pane">
                <RailroadsPanel />
                <PointsStrip pane />
            </div>
        {/snippet}
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--sn-ink)]"
                disabledColor="text-[var(--sn-disabled)]"
                borderClass="border-[var(--sn-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--sn-ink)]"
                    disabledColor="text-[var(--sn-disabled)]"
                    borderClass="rounded-[8px] border-2 border-[var(--sn-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--sn-ink)] border border-transparent rounded-[8px] text-[var(--sn-panel)] font-semibold"
                inactiveTabClass="text-[var(--sn-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--sn-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--sn-muted)]"
                        messageTextColor="text-[var(--sn-ink)]"
                        composerTextColor="text-[var(--sn-ink)]"
                        messageHoverColor="hover:bg-[var(--sn-hover-tint)]"
                        bgColor="bg-[var(--sn-panel)]"
                        inputBgColor="bg-[var(--sn-panel)]"
                        inputBorderColor="border-[var(--sn-line)]"
                        borderColor="border-[var(--sn-line)]"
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
                <div class="main">
                    <div class="map-column">
                        <div class="board-frame" {@attach followPicks} {@attach restOnResize}>
                            <ScalingWrapper
                                bind:this={wrapper}
                                justify="center"
                                controls={phone.current ? 'bottom-left' : 'top-left'}
                                {insetTop}
                                maxScale={BOARD_VIEW.maxScale}
                                maxFitScale={BOARD_VIEW.maxFitScale}
                                coverBelowScale={BOARD_VIEW.coverBelowScale}
                                renderAtViewScale
                                expandable
                                onManualViewChange={movedByHand}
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
                        {#if !railroadsPane.current}
                            <PointsStrip />
                        {/if}
                    </div>
                    <div class="side">
                        <StatusBlock />
                        <MyShares compact={railroadsPane.current} />
                        {#if !railroadsPane.current}
                            <RailroadsPanel />
                        {/if}
                    </div>
                </div>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .sn-table {
        height: 100%;
        background: var(--sn-table);
        color: var(--sn-ink);
        font-family: var(--sn-font-ui);
    }

    .column {
        container-type: inline-size;
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        padding: 0 14px 12px;
    }

    /* One band and one row, the column's full width. */
    .action-area {
        overflow: hidden;
        border: 1.5px solid var(--sn-ink);
        border-radius: 10px;
        background: var(--sn-panel);
    }

    /* In full screen the turn controls sit above the map. */
    .full-screen-controls {
        padding: 0 8px;
        background: var(--sn-table);
    }

    /* The map takes the height left; the status block and the railroads sit beside it. */
    .main {
        display: grid;
        flex: 1;
        grid-template-columns: minmax(0, 1fr) 290px;
        gap: 12px;
        min-height: 0;
        margin-top: 10px;
    }

    /* The map's frame takes the height the points track under it leaves. */
    .map-column {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
        min-height: 0;
    }

    .end-pane {
        display: flex;
        flex-direction: column;
        gap: 8px;
        height: 100%;
        min-height: 0;
        padding: 8px 6px;
    }

    /* A plain clipped area with rounded corners; the ground fills it to its edges. */
    .board-frame {
        position: relative;
        flex: 1;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        border-radius: var(--sn-radius);
        background: var(--sn-ground);
    }

    .side {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-height: 0;
        overflow-y: auto;
    }

    /* A narrow game column (the sidebar beside it at about 640 to 1000 px) stacks and scrolls as a
       phone's does: the map's frame at a fixed height, the points track, then the side blocks at
       the column's full width. */
    @container (width < 45rem) {
        .main {
            display: flex;
            flex-direction: column;
            gap: 8px;
            overflow-y: auto;
        }

        .map-column {
            flex: none;
        }

        .board-frame {
            flex: none;
            height: 430px;
        }

        .side {
            flex: none;
            overflow: visible;
        }
    }

    /* On a phone the column stacks and scrolls: the action box, the map at a fixed height, the
       status line and My shares; the railroads and the points track are a swipe to the end. */
    @media (width < 40rem) {
        .column {
            /* What the screen keeps from the map besides the platform's bars and the table's top
               padding: the table's own margin (8), the history controls (44), the turn header
               (36), an action box of a band and one row (96), the gaps (12), the status line
               (56) and the column's foot (8). */
            --sn-phone-chrome: 260px;
            /* The least the map is given on a short screen. */
            --sn-phone-map-floor: 320px;

            overflow-y: auto;
            padding: 0 6px 8px;
        }

        .main {
            display: flex;
            flex: none;
            flex-direction: column;
            gap: 6px;
            margin-top: 6px;
            overflow: visible;
        }

        .map-column {
            gap: 6px;
        }

        /* A fixed height, from the platform's own layout variables (never the harness's bar
           heights): the screen less the platform's bars, the table's top padding and the rest of
           the first screen, so the status line shows under the map on a choice-free turn. */
        .board-frame {
            flex: none;
            height: max(
                var(--sn-phone-map-floor),
                calc(
                    100dvh - var(--app-shell-height, 0px) - var(--table-top-padding, 0px) -
                        var(--sn-phone-chrome)
                )
            );
        }
    }
</style>
