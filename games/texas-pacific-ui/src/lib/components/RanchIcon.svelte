<script lang="ts">
    import RanchMarker from './board/RanchMarker.svelte'

    // The Ranch marker drawn small beside a figure.
    let { size = 14 }: { size?: number } = $props()
</script>

<svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden="true">
    <RanchMarker center={{ x: 0, y: 0 }} radius={11} />
</svg>
