<script lang="ts">
    // The Locomotive, before the first seat in turn order: a small engine in the ink colour.
    let { label = 'Locomotive' }: { label?: string } = $props()
</script>

<svg class="loco" viewBox="0 0 24 15" role="img" aria-label={label}>
    <path d="M1 10h19V7h-3V2h-6v5H6V4H3v6z" fill="currentColor"></path>
    <rect x="17.5" y="0.5" width="3" height="5" fill="currentColor"></rect>
    <path d="M20 10l3 3h-3z" fill="currentColor"></path>
    <circle cx="6" cy="12" r="2.4" fill="currentColor"></circle>
    <circle cx="14" cy="12" r="2.4" fill="currentColor"></circle>
</svg>

<style>
    .loco {
        flex: none;
        width: 20px;
        height: 13px;
        color: var(--sn-ink);
    }
</style>
