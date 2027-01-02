"""Optional Chromium input regression. Supply a local game URL or a standalone HTML file."""
from pathlib import Path
import shutil
import sys

from playwright.sync_api import sync_playwright


def center(page, selector):
    rect = page.locator(selector).first.bounding_box()
    assert rect, selector
    return rect['x'] + rect['width'] / 2, rect['y'] + rect['height'] / 2


def check(browser, url, touch):
    viewport = dict(width=390, height=844) if touch else dict(width=1176, height=692)
    page = browser.new_page(viewport=viewport, is_mobile=touch, has_touch=touch)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.clock.install(time=1700000000)
    page.clock.pause_at(1700000001)
    if not url.startswith(('http://','https://')):
        # Supply only the standalone bytes. No assets or code can come from the server.
        html = Path(url).read_bytes()
        url = 'https://paper.test/offline'
        page.context.set_offline(True)
        page.route(url, lambda route: route.fulfill(content_type='text/html; charset=utf-8', body=html))
    page.goto(url, timeout=90000)
    page.evaluate('document.fonts.ready')
    page.clock.fast_forward(60)
    session = page.context.new_cdp_session(page)

    def press(selector):
        click = page.touchscreen.tap if touch else page.mouse.click
        click(*center(page, selector))

    def finger(phase, pos=None):
        points = [dict(x=pos[0], y=pos[1], id=1)] if pos else []
        session.send('Input.dispatchTouchEvent', dict(type='touch' + phase, touchPoints=points))

    def drag(origin, destination, interrupt=False, expect=None):
        start, end = center(page, origin), center(page, destination)
        if touch:
            finger('Start', start)
            for step in range(1, 6):
                finger('Move', [(x*(5-step)+y*step)/5 for x, y in zip(start, end)])
            if expect:
                assert expect in page.locator('#aimTip').inner_text()
            finger('Cancel' if interrupt else 'End')
        else:
            page.mouse.move(*start)
            page.mouse.down()
            page.mouse.move(*end, steps=5)
            if expect:
                assert expect in page.locator('#aimTip').inner_text()
            if interrupt:
                page.evaluate("window.dispatchEvent(new Event('blur'))")
            page.mouse.up()
        assert page.locator('#dragLayer').is_hidden()

    # Freeze game time. A cancellation followed by a new press must work in the
    # same millisecond, without the old global click suppression window.
    assert not page.locator('[data-act="speed"]').count()
    assert page.locator('[data-act="help"]').count() == 1
    assert page.locator('[data-act="help"]').get_attribute('aria-label') == '玩法与连招'
    assert page.locator('[data-act="help"]').is_visible()
    if not touch:
        assert '玩法与连招' in page.locator('#nav').inner_text()
    voice = page.locator('[data-act="voice"]')
    assert voice.get_attribute('aria-pressed') == 'true'
    for value in ('false','true'):
        press('[data-act="voice"]')
        assert voice.get_attribute('aria-pressed') == value
    if not touch:
        assert not page.locator('#journal').count()
        assert page.locator('.arena').bounding_box()['width'] >= viewport['width'] * .98
        press('#hand .card:first-child')
        assert '预计 −20 血' in page.locator('#p1 .forecast').inner_text()
        assert '炸弹' in page.locator('#hand .card.partner').inner_text()
        assert page.locator('#links .pulse').count() == 1
        press('[data-act="combo"]')
        assert page.locator('dialog[open]').count() == 0
        assert page.locator('#p1 .chainTarget').is_visible()
        assert '烈焰引爆' in page.locator('.preview').inner_text()
        press('.preview .cancel')
        assert not page.locator('.forecast').count()
        assert not page.locator('#links .pulse').count()
        press('#hand .card:has-text("鲨鱼")')
        press('[data-act="combo"]')
        assert page.locator('#links .pulse').count() == 2
        press('[data-act="combo"]')
        assert page.locator('#links .pulse').count() == 1
        press('.preview .cancel')
    press('#hand .card:first-child')
    press('[data-act="combo"]')
    drag('#hand .card:has-text("炸弹")', '#p1 .portrait')
    page.clock.fast_forward(1300)
    assert '燃烧弹' in page.locator('#feed').inner_text()
    assert page.locator('#chain span').inner_text() == '20'
    page.clock.fast_forward(3000)
    assert page.locator('#chain span').inner_text() == '20'
    page.clock.fast_forward(1300)
    assert '80' in page.locator('#chain').inner_text()
    page.clock.fast_forward(3600)
    assert page.locator('#chain').is_hidden()
    assert '320' in page.locator('#p1 .hp').inner_text()
    press('#nav .training')
    press('[data-act="lesson:siege"]')
    knife = '#hand .card:has-text("菜刀")'
    weapon = '#p1 .gearIcon.weapon'
    drag(knife, weapon, interrupt=True)
    assert page.locator(weapon).count() == 1
    press(knife)
    assert page.locator('.preview [data-act="play"]').count() == 0
    drag(knife, '#hand .card:first-child')
    press('.preview .cancel')
    assert page.locator('.preview').count() == 0
    drag(knife, weapon)
    page.clock.fast_forward(850)
    assert '拆掉长矛' in page.locator('#feed').inner_text()
    page.clock.fast_forward(2450)
    assert page.locator(weapon).count() == 0
    assert page.locator('#p1 .gearIcon.shield b').inner_text() == '30'
    assert page.locator('#p1 .hp strong:visible').inner_text() == '400'
    drag('#hand .card:has-text("草莓")', '#furnace')
    page.clock.fast_forward(1350)
    assert page.locator('#feed .dispatch strong').first.inner_text() == '草莓'
    assert '墨力 +1' in page.locator('#feed').inner_text()
    assert not page.locator('#legend').text_content()
    assert page.locator('#furnace').is_disabled()
    page.clock.fast_forward(2500)
    assert not page.locator('#feed .dispatch').count()
    assert page.locator('#p0[aria-current="step"]').count() == 1
    press('#commands .end')
    assert page.locator('#p1[aria-current="step"]').count() == 1
    for _ in range(40):
        page.clock.fast_forward(4200)
        if page.locator('#commands .end:enabled').count():
            break
    assert page.locator('#furnace').is_enabled()
    press('#hand button')
    press('.preview .cancel')
    assert page.locator('.preview').count() == 0
    # Rerolling the draft changes the options, but keeps the announced map.
    def choose(key):
        page.locator('[data-act="' + key + '"]').first.evaluate('e => e.click()')

    choose('welcome')
    choose('setup')
    choose('count:4')
    assert not page.locator('#initialMap').count()
    choose('start')
    banner = page.locator('.draft-realm-banner b').inner_text()
    choose('draftReroll')
    assert page.locator('.draft-realm-banner b').inner_text() == banner
    page.locator('[data-act^="draftPick:"]:not([data-act="draftPick:20"])').first.evaluate('e => e.click()')
    page.clock.fast_forward(80)
    assert page.locator('#location').inner_text().strip().split(' · ')[0] in banner
    assert page.locator('.fighter:visible').count() == 4
    assert page.locator('.fighter[data-team=friendly]:visible').count() == 2
    assert page.locator('.fighter[data-team=enemy]:visible').count() == 2
    assert page.locator('.fighter[aria-current="step"]').count() == 1
    for i in range(4):
        page.locator('#p%d .figure[src]' % i).wait_for(state='attached', timeout=12000)
        assert page.locator('#p%d .figure' % i).evaluate('async el => { await el.decode(); return el.naturalWidth > 0 }')
    # Switch from the draft to a repeatable 2v2. Aim at both possible
    # opponents and make sure cancellation leaves no projected hit points.
    choose('practice')
    choose('lesson:squad')
    tick = page.clock.fast_forward
    tick(120)
    for commit in (False, True):
        press('#hand .card:first-child')
        press('[data-act="combo"]')
        assert page.locator('#p1 .future').inner_text() == '→ 110'
        assert page.locator('#p3 .future').inner_text() == '→ 100'
        assert page.locator('.ap-orb.spending').count() == 3
        if not commit:
            press('.preview .cancel')
            assert not page.locator('.future,.projection,.spending').count()
    press('#p1 .chainTarget')
    tick(1250)
    assert '护盾挡下' in page.locator('#chain').inner_text()
    assert '灼热' in page.locator('#feed').inner_text()
    tick(3200)
    tick(1300)
    assert page.locator('#chain span').inner_text() == '50'
    tick(3200)
    assert page.locator('#p1 .post').inner_text() == '110'
    for name in ('长矛', '水屏障'):
        press('#hand .card:has-text("'+name+'")')
        press('.preview [data-act="play"]')
        tick(3800)
    assert page.locator('#p0 .gearIcon').count() == 2
    press('#commands .end')
    for _ in range(16):
        tick(4200)
        if page.locator('.turnReview').count():
            break
    assert page.locator('.turnReview').is_visible()
    assert not page.locator('dialog[open]').count()
    press('.turnReview')
    assert page.locator('.reportMove').count() == 3
    assert '湿润' in page.locator('.reportMove').nth(1).inner_text()
    choose('close')
    drag('#hand .card:has-text("雷电")', '#p1 .portrait', interrupt=True, expect='幽冥王助攻')
    assert not page.locator('.projection,.future').count()
    press('#hand .card:has-text("雷电")')
    assert page.locator('#p1 .forecast small').inner_text() == '幽冥王助攻'
    press('#p1 .portrait')
    tick(1300)
    assert '幽冥王助攻' in page.locator('#feed').inner_text()
    assert '−90 血' in page.locator('#feed').inner_text()
    tick(3500)
    choose('practice')
    choose('lesson:beast')
    tick(100)
    drag('#hand .card:has-text("草莓")', '#p0 .portrait', expect='护盾 +30')
    tick(1600)
    assert '溢出转盾 +30' in page.locator('#feed').inner_text()
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for mobile in (False, True):
            check(chromium, sys.argv[1], mobile)
            print('Touch OK' if mobile else 'Mouse OK')
        chromium.close()
