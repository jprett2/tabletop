// The heaviest interaction on a phone, for tools/webkit-probe: in the "Building with rings"
// scenario the map zooms to the rings; a "$5" ring is pressed (a build, the map following the
// rings that are left), then Done. Run from the repo root with the harness up on port 4272:
//
//   node tools/webkit-probe/src/cli.mjs http://localhost:4272 --scenario 'Building with rings' \
//     --viewport 390x844 --board 'svg.board' --repeat 3 \
//     --steps games/southern-pacific-ui/scripts/webkit-probe-steps.mjs
//
// and the empty harness to compare with:
//
//   node tools/webkit-probe/src/cli.mjs http://localhost:4272 --viewport 390x844 --repeat 3

export default async function steps({ page, mark, time }) {
    const box = page.getByRole('region', { name: 'Action' }).last()
    const done = box.getByRole('button', { name: 'Done', exact: true })
    await done.waitFor()
    await mark('rings')
    await time('build', () => page.locator('[data-link][aria-label$=" $5"]').first().click())
    await mark('after a build')
    await time('done', () => done.click())
    await mark('dividends')
}
