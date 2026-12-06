<script lang="ts">
    // A heading over a block in a pane of its own (the railroads; on a phone, the tracks too).
    let { title }: { title: string } = $props()
</script>

<h2 class="title">{title}</h2>

<style>
    .title {
        display: flex;
        flex: none;
        align-items: center;
        height: 36px;
        padding: 0 8px;
        color: var(--tp-ink);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.09em;
        text-transform: uppercase;
    }
</style>
