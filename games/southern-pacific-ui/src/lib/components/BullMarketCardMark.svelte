<script lang="ts">
    let { width = 18 }: { width?: number } = $props()
</script>

<!-- The Bull Market card: a small drawn card with a rising line. -->
<svg
    class="bull-card"
    viewBox="0 0 22 16"
    {width}
    height={(width * 16) / 22}
    role="img"
    aria-label="Bull Market card"
>
    <rect
        x="0.8"
        y="0.8"
        width="20.4"
        height="14.4"
        rx="2.5"
        fill="var(--sp-panel)"
        stroke="var(--sp-ink)"
        stroke-width="1.4"
    ></rect>
    <path
        d="M4 12 L8 8 L11 10 L17 4"
        fill="none"
        stroke="var(--sp-ink)"
        stroke-width="1.8"
        stroke-linejoin="round"
    ></path>
    <path d="M13.5 3.6 L17.6 3.4 L17.4 7.5Z" fill="var(--sp-ink)"></path>
</svg>

<style>
    .bull-card {
        display: inline-block;
        flex: none;
        vertical-align: middle;
    }
</style>
