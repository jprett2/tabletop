<script lang="ts">
    // A Decision's track: one box per place from Start to End, the marker's box dark, the last
    // box lettered E. Its name is given by whatever holds it.
    let { marker, end, small = false }: { marker: number; end: number; small?: boolean } = $props()
</script>

<span class="track" class:small aria-hidden="true">
    {#each { length: end + 1 }, place (place)}
        <i class:on={place === marker} class:end={place === end}>{place === end ? 'E' : ''}</i>
    {/each}
</span>

<style>
    .track {
        display: inline-flex;
        gap: 2px;
        vertical-align: middle;
    }

    i {
        display: grid;
        width: 17px;
        height: 17px;
        place-items: center;
        border: 1px solid var(--tp-box-line);
        border-radius: 3px;
        background: var(--tp-panel);
        color: var(--tp-muted);
        font-size: 9.5px;
        font-style: normal;
        font-weight: 800;
    }

    i.end {
        background: var(--tp-past-fill);
    }

    i.on {
        border-color: var(--tp-ink);
        background: var(--tp-ink);
        color: var(--tp-on-band);
    }

    .small i {
        width: 13px;
        height: 16px;
        font-size: 8.5px;
    }
</style>
