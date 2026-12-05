<script lang="ts">
    import { untrack } from 'svelte'
    import type { Attachment } from 'svelte/attachments'
    import { MediaQuery } from 'svelte/reactivity'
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
    import type {
        ColoradoMidlandGameState,
        HydratedColoradoMidlandGameState
    } from '@tabletop/colorado-midland'
    import {
        ACTION_ROW_KEY,
        BOARD_FRAME_KEY,
        prefersReducedMotion
    } from '$lib/animators/motion.svelte.js'
    import { ColoradoMidlandGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import BoardPopup from './BoardPopup.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import MineTrack from './MineTrack.svelte'
    import MotionLayer from './MotionLayer.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import RailroadCards from './RailroadCards.svelte'
    import StatusBlock from './StatusBlock.svelte'
    import { FontFaces } from '$lib/fonts/fonts.js'
    import { SettledScale } from '$lib/utils/settledScale.svelte.js'
    import { railroadsPane } from '$lib/utils/tableLayout.svelte.js'
    import { BOARD_WIDTH } from '$lib/utils/boardGeometry.js'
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

    let {
        gameSession
    }: { gameSession: GameSession<ColoradoMidlandGameState, HydratedColoradoMidlandGameState> } =
        $props()
    const session = untrack(() => {
        assert(
            gameSession instanceof ColoradoMidlandGameSession,
            'Colorado Midland needs its own session'
        )
        return gameSession
    })
    setGameSession(session)

    let wrapper = $state<ScalingWrapper>()

    // The map's names follow the scale the view settles at, so a zoom never flickers them in and
    // out at their legible size on its way, and none is drawn before the view has settled.
    const nameScale = new SettledScale()
    const watchScale: Attachment<HTMLElement> = () => {
        const scale = wrapper?.viewScale()
        if (scale !== undefined) nameScale.see(scale)
        return () => nameScale.dispose()
    }

    // The zoom and full-screen controls sit at the map's top left, and at its foot on a phone.
    const phone = new MediaQuery('(width < 40rem)')

    // The part of the frame the map shows.
    function viewOf(frame: HTMLElement): ViewSize {
        return { width: frame.clientWidth, height: frame.clientHeight - BOARD_VIEW.insetTop }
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
        const scale = board.width / BOARD_WIDTH
        return {
            x: (view.left - board.left) / scale,
            y: (view.top + BOARD_VIEW.insetTop - board.top) / scale,
            width: view.width / scale,
            height: (view.height - BOARD_VIEW.insetTop) / scale
        }
    }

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

    const pickZoom = new PickZoom()
    let restoreView: (() => void) | undefined

    // Whether the map rests where the wrapper lays it out; a zoom to picks or a pan or zoom by
    // hand moves it off, and a return to the rest puts it back.
    let resting = true

    function movedByHand() {
        resting = false
        pickZoom.moveByHand()
    }

    // Puts the map at its rest: the whole map fitted on a desktop frame, and on a phone the board's
    // centre at the resting floor (pickFocus.ts has the rule). With reduced motion it jumps.
    function rest(view: ScalingWrapper, frame: HTMLElement, glide: boolean) {
        const animate = glide && !prefersReducedMotion()
        const focus = restingFocus(viewOf(frame))
        if (focus) {
            view.focusRect(focus.rect, { maxScale: focus.maxScale, padding: 0, animate })
        } else {
            view.fitToContent({ animate })
        }
        resting = true
    }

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

    // The map follows a step's picks (building track, starting a railroad): it zooms to the first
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
                restoreView = rememberView(view, frame)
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

{#each FontFaces as face (face.url)}
    <CustomFont
        fontFamily={face.family}
        url={face.url}
        format="woff2"
        fontWeight={face.weight}
        fontStyle={face.style}
    />
{/each}

<div class="cm-table" data-testid="colorado-midland-table">
    <MotionLayer />
    <!-- The railroads' own pane, where there is one, peeks in beside the game column like the
         sidebar; on a phone each peeks 5 vw, so the game column keeps 90 vw, and one swipe turns
         one column. -->
    <DefaultTableLayout
        showEndSidebar={railroadsPane.current}
        phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}
    >
        {#snippet endContent()}
            <div class="end-pane">
                <RailroadCards pane />
            </div>
        {/snippet}
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--cm-ink)]"
                disabledColor="text-[var(--cm-disabled)]"
                borderClass="border-[var(--cm-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--cm-ink)]"
                    disabledColor="text-[var(--cm-disabled)]"
                    borderClass="rounded-[8px] border-2 border-[var(--cm-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--cm-ink)] border border-transparent rounded-[8px] text-[var(--cm-panel)] font-semibold"
                inactiveTabClass="text-[var(--cm-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--cm-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--cm-muted)]"
                        messageTextColor="text-[var(--cm-ink)]"
                        composerTextColor="text-[var(--cm-ink)]"
                        messageHoverColor="hover:bg-[var(--cm-hover-tint)]"
                        bgColor="bg-[var(--cm-panel)]"
                        inputBgColor="bg-[var(--cm-panel)]"
                        inputBorderColor="border-[var(--cm-line)]"
                        borderColor="border-[var(--cm-line)]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            <div class="column">
                <div class="shrink-0">
                    <Header />
                    <div class="action-area" {@attach session.motion.target(ACTION_ROW_KEY)}>
                        <ActionArea />
                    </div>
                </div>
                <div class="main">
                    <div class="map-column">
                        <div
                            class="board-frame"
                            {@attach followPicks}
                            {@attach restOnResize}
                            {@attach watchScale}
                            {@attach session.motion.target(BOARD_FRAME_KEY)}
                        >
                            <ScalingWrapper
                                bind:this={wrapper}
                                justify="center"
                                controls={phone.current ? 'bottom-left' : 'top-left'}
                                insetTop={BOARD_VIEW.insetTop}
                                maxScale={BOARD_VIEW.maxScale}
                                maxFitScale={BOARD_VIEW.maxFitScale}
                                coverBelowScale={BOARD_VIEW.coverBelowScale}
                                renderAtViewScale
                                expandable
                                onManualViewChange={movedByHand}
                            >
                                <Board viewScale={nameScale.current ?? 0} />
                                {#snippet toolbar()}
                                    <BoardPopup />
                                    <div {@attach watchExpansion}>
                                        {#if expanded}
                                            <div class="full-screen-controls">
                                                <Header />
                                                <div
                                                    class="action-area"
                                                    {@attach session.motion.target(ACTION_ROW_KEY)}
                                                >
                                                    <ActionArea />
                                                </div>
                                            </div>
                                        {/if}
                                    </div>
                                {/snippet}
                            </ScalingWrapper>
                        </div>
                        {#if !railroadsPane.current}
                            <RailroadCards />
                        {/if}
                    </div>
                    <div class="side">
                        <StatusBlock />
                        <MineTrack />
                    </div>
                </div>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .cm-table {
        height: 100%;
        background: var(--cm-table);
        color: var(--cm-ink);
        font-family: var(--cm-font-ui);
    }

    .column {
        container-type: inline-size;
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        padding: 0 8px 8px;
    }

    /* One band and one row, the column's full width. */
    .action-area {
        overflow: hidden;
        border: 1.5px solid var(--cm-ink);
        border-radius: 10px;
        background: var(--cm-panel);
    }

    /* In full screen the turn controls sit above the map. */
    .full-screen-controls {
        padding: 0 8px;
        background: var(--cm-table);
    }

    /* The map takes the height left; the status block and the Mine Track sit beside it. */
    .main {
        display: grid;
        flex: 1;
        grid-template-columns: minmax(0, 1fr) 250px;
        gap: 10px;
        min-height: 0;
        margin-top: 8px;
    }

    /* The map's frame takes the height the railroad cards under it leave. */
    .map-column {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
        min-height: 0;
    }

    /* The railroads' own pane: on a phone it scrolls like the game column. */
    .end-pane {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
    }

    /* A plain clipped area with rounded corners; the ground fills it to its edges. */
    .board-frame {
        position: relative;
        flex: 1;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        border-radius: var(--cm-radius);
        background: var(--cm-ground);
    }

    .side {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-height: 0;
    }

    /* A narrow game column (the sidebar beside it at 640 to about 1000 px) stacks and scrolls as
       a phone's does: the map's frame at a fixed height, the railroad cards, then the status
       block and the Mine Track at the column's full width, so every name keeps its room. */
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
        }
    }

    /* On a phone the column stacks and scrolls: the action box, the map at a fixed height, the
       status line and the Mine Track. */
    @media (width < 40rem) {
        .column {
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

        .board-frame {
            flex: none;
            height: 430px;
        }

        .side {
            display: flex;
            flex-direction: column;
            gap: 6px;
        }
    }
</style>
