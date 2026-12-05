<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { PANEL, actionBoxRect, awardsPanelRect, panelRect } from '$lib/utils/marginPanel.js'
    import { ACTION_LABEL } from '$lib/utils/wording.js'
    import Locomotive from './Locomotive.svelte'

    // At the end of the game the panel holds the awards instead, where the table asks for them.
    let { awards = false }: { awards?: boolean } = $props()

    const gameSession = getGameSession()

    const ended = $derived(awards && gameSession.awards.length > 0)
    const awardsPanel = awardsPanelRect()
    const awardsTop = awardsPanel.y + PANEL.padding + PANEL.titleHeight + PANEL.boxGap

    const LIMITS = [3, 4, 5, 6, 7, 8]

    const claimer = $derived(gameSession.gameState.orientExpress?.playerId)
    const panel = $derived(panelRect(claimer !== undefined))
    const titleY = $derived(panel.y + PANEL.padding + PANEL.titleSize - 1)
    const limitTop = $derived(panel.y + panel.height - PANEL.padding - PANEL.limitHeight)
    const claimTop = $derived(limitTop - PANEL.gap - PANEL.claimHeight)
    const limitsLeft = $derived(
        panel.x +
            panel.width -
            PANEL.padding -
            LIMITS.length * PANEL.limitBox -
            (LIMITS.length - 1) * PANEL.limitGap
    )

    // A box's locomotives, three a row, centred in the box under its label.
    function locomotiveAt(
        index: number,
        count: number,
        box: { x: number; y: number; width: number }
    ) {
        const { width, height, gap, perRow } = PANEL.locomotive
        const row = Math.floor(index / perRow)
        const inRow = Math.min(perRow, count - row * perRow)
        const column = index % perRow
        const rowWidth = inRow * width + (inRow - 1) * gap
        return {
            x: box.x + (box.width - rowWidth) / 2 + column * (width + gap),
            y: box.y + 17 + row * (height + gap)
        }
    }
</script>

<!-- Drawn on the board in its south-west corner, where there are no hexes, so it pans and zooms
     with the map and covers no hex. -->
{#if ended}
    <g class="margin-panel" data-margin-panel data-awards-panel>
        <rect
            x={awardsPanel.x}
            y={awardsPanel.y}
            width={awardsPanel.width}
            height={awardsPanel.height}
            rx="9"
            fill="var(--br-panel)"
            stroke="var(--br-line)"
            stroke-width="1"
        ></rect>
        <text
            class="title"
            x={awardsPanel.x + PANEL.padding}
            y={awardsPanel.y + PANEL.padding + PANEL.titleSize - 1}
            font-size={PANEL.titleSize}>Awards</text
        >
        {#each gameSession.awards as award, index (award.award)}
            {@const baseline = awardsTop + index * PANEL.awardRow + 12}
            {@const right = awardsPanel.x + awardsPanel.width - PANEL.padding}
            <g role="group" aria-label={award.label} data-award={award.award}>
                <text class="award" x={awardsPanel.x + PANEL.padding} y={baseline} font-size="11.5"
                    >{award.label}<tspan class="award-points" dx="5">{award.points}</tspan
                    >{#if award.figure}<tspan class="award-figure" dx="5">{award.figure}</tspan
                        >{/if}</text
                >
                {#each award.winners.toReversed() as winner, place (winner.playerId)}
                    {@const cx = right - 7 - place * 17}
                    <g role="img" aria-label={gameSession.getPlayerName(winner.playerId)}>
                        <circle
                            {cx}
                            cy={baseline - 4}
                            r="7"
                            fill={gameSession.colors.getPlayerUiColor(winner.playerId)}
                            stroke="var(--br-ink)"
                            stroke-width="1"
                        ></circle>
                        <text
                            class="chip"
                            x={cx}
                            y={baseline - 0.6}
                            font-size="9"
                            fill={gameSession.colors.getPlayerTextColorValue(winner.playerId)}
                            >{gameSession.playerInitial(winner.playerId)}</text
                        >
                    </g>
                {/each}
            </g>
        {/each}
    </g>
{:else}
    <g class="margin-panel" data-margin-panel>
        <rect
            x={panel.x}
            y={panel.y}
            width={panel.width}
            height={panel.height}
            rx="9"
            fill="var(--br-panel)"
            stroke="var(--br-line)"
            stroke-width="1"
        ></rect>
        <text class="title" x={panel.x + PANEL.padding} y={titleY} font-size={PANEL.titleSize}
            >Actions</text
        >
        {#each gameSession.locomotiveBoxes as box, index (box.space)}
            {@const rect = actionBoxRect(panel, index)}
            <g role="group" aria-label={ACTION_LABEL[box.space]}>
                <rect
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx="6"
                    fill="var(--br-panel)"
                    stroke="var(--br-line)"
                    stroke-width="1"
                ></rect>
                <text class="box-label" x={rect.x + rect.width / 2} y={rect.y + 12} font-size="11"
                    >{ACTION_LABEL[box.space]}</text
                >
                {#each box.playerIds as playerId, place (playerId)}
                    {@const at = locomotiveAt(place, box.playerIds.length, rect)}
                    <Locomotive {playerId} x={at.x} y={at.y} />
                {/each}
            </g>
        {/each}
        {#if claimer}
            <text
                class="title"
                x={panel.x + PANEL.padding}
                y={claimTop + PANEL.claimHeight - 5}
                font-size={PANEL.titleSize}>Orient Express</text
            >
            <g role="img" aria-label={gameSession.getPlayerName(claimer)}>
                <circle
                    cx={panel.x + panel.width - PANEL.padding - 9}
                    cy={claimTop + PANEL.claimHeight / 2}
                    r="8"
                    fill={gameSession.colors.getPlayerUiColor(claimer)}
                    stroke="var(--br-ink)"
                    stroke-width="1"
                ></circle>
                <text
                    class="chip"
                    x={panel.x + panel.width - PANEL.padding - 9}
                    y={claimTop + PANEL.claimHeight / 2 + 3.6}
                    font-size="10"
                    fill={gameSession.colors.getPlayerTextColorValue(claimer)}
                    >{gameSession.playerInitial(claimer)}</text
                >
            </g>
        {/if}
        <text
            class="title"
            x={panel.x + PANEL.padding}
            y={limitTop + PANEL.limitHeight - 5}
            font-size={PANEL.titleSize}>Build limit</text
        >
        <g role="img" aria-label="Build limit {gameSession.gameState.buildLimit}">
            {#each LIMITS as limit, index (limit)}
                {@const current = limit === gameSession.gameState.buildLimit}
                <rect
                    x={limitsLeft + index * (PANEL.limitBox + PANEL.limitGap)}
                    y={limitTop}
                    width={PANEL.limitBox}
                    height={PANEL.limitHeight}
                    rx="4"
                    fill={current ? 'var(--br-ink)' : 'var(--br-panel)'}
                    stroke={current ? 'var(--br-ink)' : 'var(--br-line)'}
                    stroke-width="1"
                    data-limit={limit}
                    data-current={current}
                ></rect>
                <text
                    class="limit"
                    x={limitsLeft + index * (PANEL.limitBox + PANEL.limitGap) + PANEL.limitBox / 2}
                    y={limitTop + 14}
                    font-size="12"
                    fill={current ? 'var(--br-on-ink)' : 'var(--br-muted)'}>{limit}</text
                >
            {/each}
        </g>
    </g>
{/if}

<style>
    .title {
        fill: var(--br-muted);
        font-family: var(--br-font-ui);
        font-weight: 800;
        letter-spacing: 0.09em;
        text-transform: uppercase;
    }

    .box-label {
        fill: var(--br-ink);
        font-family: var(--br-font-ui);
        font-weight: 700;
        text-anchor: middle;
    }

    .award {
        fill: var(--br-ink);
        font-family: var(--br-font-ui);
        font-weight: 700;
    }

    .award-points {
        font-size: 10.5px;
    }

    .award-figure {
        fill: var(--br-muted);
        font-size: 10.5px;
        font-weight: 500;
    }

    .limit,
    .chip {
        font-family: var(--br-font-ui);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
