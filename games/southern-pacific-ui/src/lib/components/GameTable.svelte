<script lang="ts">
    import { untrack } from 'svelte'
    import type { Attachment } from 'svelte/attachments'
    import {
        CustomFont,
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        HistoryControls,
        ScalingWrapper,
        visualClientRect,
        type GameSession
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { HydratedSpGameState, SpGameState } from '@tabletop/southern-pacific'
    import { ACTION_ROW_KEY, BOARD_FRAME_KEY } from '$lib/animators/motion.svelte.js'
    import { FontFaces } from '$lib/fonts/fonts.js'
    import { SpGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD, type Rect } from '$lib/utils/boardLayout.js'
    import {
        BOARD_VIEW,
        PickZoom,
        groundReach,
        pickFocus,
        picksInView,
        restingShown,
        type ViewSize
    } from '$lib/utils/pickFocus.js'
    import { cardsBeside, wideTable } from '$lib/utils/tableLayout.svelte.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import MotionLayer from './MotionLayer.svelte'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import RailroadsPanel from './RailroadsPanel.svelte'
    import StatusBlock from './StatusBlock.svelte'

    let { gameSession }: { gameSession: GameSession<SpGameState, HydratedSpGameState> } = $props()
    const session = untrack(() => {
        assert(gameSession instanceof SpGameSession, 'Southern Pacific needs its own session')
        return gameSession
    })
    setGameSession(session)

    let wrapper = $state<ScalingWrapper>()

    // The wrapper shows full screen only as its dialog becoming modal; the turn header and the
    // action box then render inside it, since everything outside a modal dialog is inert, and the
    // zoom controls move to the lower left, clear of them.
    let expanded = $state(false)
    const watchExpansion: Attachment<HTMLElement> = (node) => {
        const dialog = node.closest('dialog')
        if (!dialog) {
            return
        }
        const read = () => {
            expanded = dialog.matches(':modal')
        }
        const observer = new MutationObserver(read)
        observer.observe(dialog, { attributes: true, attributeFilter: ['role'] })
        read()
        return () => observer.disconnect()
    }

    // The wrapper's whole view as its overlay measures it; it follows a resize and full screen.
    // The land and the water are drawn only as far as that view can reach.
    let frameWidth = $state(0)
    let frameHeight = $state(0)
    const reach = $derived(
        frameWidth > 0 && frameHeight > 0
            ? groundReach({ width: frameWidth, height: frameHeight })
            : BOARD
    )

    function viewOf(frame: HTMLElement): ViewSize {
        return { width: frame.clientWidth, height: frame.clientHeight }
    }

    // The part of the board the frame shows now, in map units, read from where the map is drawn.
    function shownOf(frame: HTMLElement): Rect | undefined {
        // Measured as drawn: the board sits in the wrapper's CSS zoom, which older Safari leaves
        // out of getBoundingClientRect.
        const svg = frame.querySelector('svg.board')
        const board = svg ? visualClientRect(svg) : undefined
        if (!board || board.width === 0) {
            return undefined
        }
        const view = frame.getBoundingClientRect()
        const scale = board.width / BOARD.width
        return {
            x: BOARD.x + (view.left - board.left) / scale,
            y: BOARD.y + (view.top - board.top) / scale,
            width: view.width / scale,
            height: view.height / scale
        }
    }

    const pickZoom = new PickZoom()
    let restoreView: (() => void) | undefined

    // Whether the map rests where the wrapper lays it out: the whole map fitted, or a phone's
    // cover fit. A zoom to rings or a pan or zoom by hand moves it off; a return puts it back.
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

    // The map follows a step's rings (the free first link, building or buying track): it zooms
    // to the first ones, keeps later ones in view, stops following after a manual pan or zoom,
    // and returns to the view from before the first zoom when the step ends (pickFocus.ts).
    const followPicks: Attachment<HTMLElement> = (frame) => {
        const step = session.pickStep
        const picks = session.linkTargets.map((target) => target.linkId)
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
            const focus = pickFocus(move.picks, size)
            if (focus) {
                view.focusRect(
                    {
                        x: focus.rect.x - BOARD.x,
                        y: focus.rect.y - BOARD.y,
                        width: focus.rect.width,
                        height: focus.rect.height
                    },
                    { maxScale: focus.maxScale, padding: 0 }
                )
                resting = false
            }
        })
    }
</script>

{#snippet turnControls()}
    <Header />
    <div class="action-box" {@attach session.motion.target(ACTION_ROW_KEY)}>
        <ActionArea />
    </div>
{/snippet}

<!-- The map's own face, self-hosted (fonts/fonts.ts). -->
{#each FontFaces as face (face.url)}
    <CustomFont
        fontFamily={face.family}
        url={face.url}
        format="woff2"
        fontWeight={face.weight}
        fontStyle={face.style}
    />
{/each}

<div class="sp-table" data-testid="sp-table">
    <MotionLayer />
    <!-- On a phone the railroads' pane peeks in beside the game column like the sidebar: each
         peeks 5 vw, so the game column keeps 90 vw, and one swipe turns one page. -->
    <DefaultTableLayout
        showEndSidebar={!wideTable.current}
        phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}
    >
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--sp-ink)]"
                disabledColor="text-[var(--sp-muted)]"
                borderClass="border-[var(--sp-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--sp-ink)]"
                    disabledColor="text-[var(--sp-muted)]"
                    borderClass="rounded-[8px] border-2 border-[var(--sp-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--sp-ink)] border border-transparent rounded-[8px] text-[var(--sp-panel)] font-semibold"
                inactiveTabClass="text-[var(--sp-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--sp-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--sp-muted)]"
                        messageTextColor="text-[var(--sp-ink)]"
                        composerTextColor="text-[var(--sp-ink)]"
                        messageHoverColor="hover:bg-[var(--sp-hairline)]"
                        bgColor="bg-[var(--sp-panel)]"
                        inputBgColor="bg-[var(--sp-panel)]"
                        inputBorderColor="border-[var(--sp-line)]"
                        borderColor="border-[var(--sp-line)]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet endContent()}
            <div class="railroads-pane">
                <h2 class="pane-heading">Railroads</h2>
                <RailroadsPanel pane />
            </div>
        {/snippet}
        {#snippet gameContent()}
            <div class="table-column">
                {@render turnControls()}
                <div class="play" class:stacked={wideTable.current && !cardsBeside.current}>
                    <div
                        class="board-frame"
                        {@attach followPicks}
                        {@attach session.motion.target(BOARD_FRAME_KEY)}
                    >
                        <ScalingWrapper
                            bind:this={wrapper}
                            justify="center"
                            controls={wideTable.current && !expanded ? 'top-left' : 'bottom-left'}
                            insetTop={BOARD_VIEW.insetTop}
                            maxScale={BOARD_VIEW.maxScale}
                            maxFitScale={BOARD_VIEW.maxFitScale}
                            coverBelowScale={BOARD_VIEW.coverBelowScale}
                            renderAtViewScale
                            expandable
                            onManualViewChange={movedByHand}
                        >
                            <Board {reach} />
                            {#snippet toolbar()}
                                <div {@attach watchExpansion}>
                                    {#if expanded}
                                        <div class="fullscreen-controls">
                                            {@render turnControls()}
                                        </div>
                                    {/if}
                                </div>
                            {/snippet}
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
                    {#if wideTable.current && cardsBeside.current}
                        <aside class="railroad-column" aria-label="Railroads">
                            <StatusBlock />
                            <RailroadsPanel />
                        </aside>
                    {:else if wideTable.current}
                        <aside class="railroads-under" aria-label="Railroads">
                            <StatusBlock compact />
                            <RailroadsPanel grid />
                        </aside>
                    {/if}
                </div>
                {#if !wideTable.current}
                    <div class="status-line">
                        <StatusBlock compact />
                    </div>
                {/if}
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    /* The wrapper's view, measured; it shows nothing and takes no pointer. */
    .frame-measure {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .sp-table {
        background-color: var(--sp-table);
        color: var(--sp-ink);
        font-family: var(--sp-font-ui);
    }

    .table-column {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        padding: 0 6px 8px;
    }

    /* The full-width action box: one band and one row, the same height at every step. From 64rem
       the tallest row (dividends paying five holders) takes two lines in windows up to about
       1130 px wide, so the box keeps that height at every step and every width. */
    .action-box {
        display: flex;
        flex: none;
        flex-direction: column;
        min-height: 128px;
    }

    /* Beside the sidebar but under 64rem the column is 320 px to 680 px wide and a long row wraps,
       so the box keeps the height of the tallest row at 640 px (dividends paying five holders,
       three lines) at every step, and the map below it never moves. */
    @media (40rem <= width < 64rem) {
        .action-box {
            min-height: 182px;
        }
    }

    .play {
        display: flex;
        flex: 1;
        gap: 12px;
        min-width: 0;
        min-height: 0;
        margin-top: 10px;
    }

    /* The map's frame: a plain clipped area with rounded corners, no line round it. The board's
       own ground fills it, here and in full screen. */
    .board-frame {
        position: relative;
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        border-radius: 8px;
    }

    /* Below the column's width the cards go under the map, and the map keeps a usable height; the
       column scrolls when the window is short. */
    .play.stacked {
        flex-direction: column;
        gap: 8px;
        overflow-y: auto;
    }

    .play.stacked .board-frame {
        flex: 1 0 360px;
    }

    .railroads-under {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: 7px;
    }

    .railroad-column {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: 7px;
        width: 260px;
        min-height: 0;
        overflow-y: auto;
    }

    .railroads-pane {
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 8px;
        min-height: 0;
        padding: 8px 8px 14px;
        overflow-y: auto;
    }

    .pane-heading {
        margin: 4px 2px 0;
        color: var(--sp-muted);
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
    }

    /* Full screen: the turn header and the action box over the map, on the table's colour. */
    .fullscreen-controls {
        padding: 0 8px 8px;
        background: var(--sp-table);
    }

    .status-line {
        flex: none;
        margin: 6px 6px 0;
    }

    @media (width < 40rem) {
        /* On a phone the column is the platform's table height: the header, the action box and
           the status line keep their own heights and the map takes the rest, so the status line
           stays on screen under any bars the page has. The column scrolls only on a screen too
           short for the map's floor. */
        .table-column {
            padding: 0 0 8px;
            overflow-y: auto;
        }

        .action-box {
            min-height: 0;
            margin: 0 6px;
        }

        .play {
            flex: 1 0 auto;
            flex-direction: column;
            gap: 0;
            margin-top: 6px;
        }

        .board-frame {
            flex: 1 0 0;
            min-height: 300px;
            margin: 0 6px;
        }
    }
</style>
