<script lang="ts">
    // A district's victory points as the board shows them: a white disc with an ink ring and figure.
    let { value, small = false }: { value: number; small?: boolean } = $props()
</script>

<span class="badge" class:small aria-hidden="true">{value}</span>

<style>
    .badge {
        display: inline-grid;
        flex: none;
        place-items: center;
        width: 20px;
        height: 20px;
        border: 1.5px solid var(--cm-badge-ring);
        border-radius: 50%;
        background: var(--cm-badge);
        color: var(--cm-on-badge);
        font-size: 11px;
        font-weight: 800;
        line-height: 1;
    }

    .small {
        width: 16px;
        height: 16px;
        font-size: 10px;
    }
</style>
