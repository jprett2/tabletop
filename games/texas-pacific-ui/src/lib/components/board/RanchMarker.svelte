<script lang="ts">
    import type { Point } from '@tabletop/common'

    // The Ranch marker: a small hexagon with a steer's head, drawn in code.
    let { center, radius }: { center: Point; radius: number } = $props()

    const unit = $derived(radius / 11)
    const points = $derived(
        [0, 1, 2, 3, 4, 5]
            .map((corner) => {
                const angle = (Math.PI / 3) * corner
                return `${(center.x + radius * Math.cos(angle)).toFixed(1)},${(center.y + radius * Math.sin(angle)).toFixed(1)}`
            })
            .join(' ')
    )
    const horns = $derived.by(() => {
        const { x, y } = center
        const u = unit
        return `M${x - 8 * u} ${y - 4 * u} Q${x - 4.5 * u} ${y + 0.5 * u} ${x} ${y - 1.5 * u} Q${x + 4.5 * u} ${y + 0.5 * u} ${x + 8 * u} ${y - 4 * u}`
    })
</script>

<polygon {points} fill="var(--tp-marker)" stroke="var(--tp-marker-ink)" stroke-width={1.3 * unit}
></polygon>
<path
    d={horns}
    fill="none"
    stroke="var(--tp-marker-ink)"
    stroke-width={1.7 * unit}
    stroke-linecap="round"
></path>
<ellipse
    cx={center.x}
    cy={center.y + 2 * unit}
    rx={2.6 * unit}
    ry={4.2 * unit}
    fill="var(--tp-marker-ink)"
></ellipse>
