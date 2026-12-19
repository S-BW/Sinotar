// 全局提示框
const tooltip = document.getElementById('global-tooltip');


// ================= 药物管线进度条定位与分隔线 =================
// 使用 offsetTop/offsetHeight（布局坐标），不受 phase 滚动入场动画的 transform 影响
function layoutTop(el) {
    let top = 0;
    while (el) { top += el.offsetTop; el = el.offsetParent; }
    return top;
}

function updateDrugLinePositions() {
    const trackLines = document.querySelector('.drug-track-lines');
    const phase3Content = document.querySelector('.phase-3 .phase-content');
    const sin4 = document.querySelector('.drug-line.in-progress');

    if (trackLines && phase3Content && sin4) {
        const trackTop = layoutTop(trackLines);
        const contentMid = layoutTop(phase3Content) + phase3Content.offsetHeight / 2;
        sin4.style.height = Math.max(0, contentMid - trackTop) + 'px';
    }
}

// 用 CSS mask 在 drug-bar 上“切开” phase-content 之间的间隙
// 所有位置以 drug-track-lines 顶部为基准，确保切口与左侧 phase-content 间隙对齐
function applySegmentedMasks() {
    const trackLines = document.querySelector('.drug-track-lines');
    const phaseContents = document.querySelectorAll('.phase-content');
    const completedLines = document.querySelectorAll('.drug-line.completed');
    const inProgressLine = document.querySelector('.drug-line.in-progress');

    if (!trackLines || phaseContents.length === 0) return;

    const trackTop = layoutTop(trackLines);
    const trackHeight = trackLines.offsetHeight;

    // 以每个 phase-content 的可见区域作为进度条上的显示段
    const contentSegments = Array.from(phaseContents).map(content => ({
        start: layoutTop(content) - trackTop,
        end: layoutTop(content) + content.offsetHeight - trackTop
    })).map(seg => ({
        start: Math.max(0, seg.start),
        end: Math.min(trackHeight, seg.end)
    })).filter(seg => seg.end > seg.start);

    // 为每条 drug-line 生成 mask：以该线自身顶部为基准，把 phase-content 的绝对位置
    // 转换为线内相对位置，确保无论线多长，切口在屏幕上的绝对位置都对齐。
    function applyMaskToLine(line) {
        const bar = line.querySelector('.drug-bar');
        if (!bar) return;

        const lineTop = layoutTop(line) - trackTop;
        const lineHeight = line.offsetHeight;

        const segments = contentSegments
            .map(seg => ({
                start: seg.start - lineTop,
                end: seg.end - lineTop
            }))
            .map(seg => ({
                start: Math.max(0, seg.start),
                end: Math.min(lineHeight, seg.end)
            }))
            .filter(seg => seg.end > seg.start);

        bar.style.setProperty('--mask-gradient', buildMaskGradient(segments, lineHeight));
    }

    completedLines.forEach(applyMaskToLine);
    if (inProgressLine) applyMaskToLine(inProgressLine);
}

function buildMaskGradient(segments, totalHeight) {
    if (totalHeight <= 0) return 'none';
    const stops = [];
    let pos = 0;
    segments.forEach(seg => {
        const s = Math.max(0, Math.min(100, seg.start / totalHeight * 100));
        const e = Math.max(0, Math.min(100, seg.end / totalHeight * 100));
        if (s > pos) {
            stops.push(`transparent ${pos.toFixed(3)}%`, `transparent ${s.toFixed(3)}%`);
        }
        if (e > s) {
            stops.push(`black ${s.toFixed(3)}%`, `black ${e.toFixed(3)}%`);
        }
        pos = e;
    });
    if (pos < 100) {
        stops.push(`transparent ${pos.toFixed(3)}%`, `transparent 100%`);
    }
    return `linear-gradient(to bottom, ${stops.join(', ')})`;
}

function refreshDrugTrack() {
    updateDrugLinePositions();
    applySegmentedMasks();
}

window.addEventListener('load', refreshDrugTrack);
window.addEventListener('resize', refreshDrugTrack);

// 字体/图片异步加载导致布局变化时，重新对齐管线切口
if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(refreshDrugTrack);
}
setTimeout(refreshDrugTrack, 500);

if (typeof ResizeObserver !== 'undefined') {
    const drugTrackObserver = new ResizeObserver(refreshDrugTrack);
    window.addEventListener('load', function () {
        document.querySelectorAll('.phase-content').forEach(function (c) { drugTrackObserver.observe(c); });
        drugTrackObserver.observe(document.body);
    });
}

// 为所有带 data-tooltip 的元素添加悬停事件（事件委托，支持动态内容）
document.body.addEventListener('mouseover', function(e) {
    const target = e.target.closest('[data-tooltip]');
    if (!target) return;
    const text = target.getAttribute('data-tooltip');
    tooltip.textContent = text;
    tooltip.classList.add('visible');
    updateTooltipPosition(e);
});

document.body.addEventListener('mousemove', function(e) {
    if (!e.target.closest('[data-tooltip]')) return;
    updateTooltipPosition(e);
});

document.body.addEventListener('mouseout', function(e) {
    const target = e.target.closest('[data-tooltip]');
    if (!target) return;
    tooltip.classList.remove('visible');
});

function updateTooltipPosition(e) {
    const x = e.clientX;
    const y = e.clientY;
    
    // 计算提示框位置（在鼠标上方）
    let top = y - tooltip.offsetHeight - 10;
    let left = x - tooltip.offsetWidth / 2;
    
    // 边界检查
    if (left < 10) left = 10;
    if (left + tooltip.offsetWidth > window.innerWidth - 10) {
        left = window.innerWidth - tooltip.offsetWidth - 10;
    }
    if (top < 10) top = y + 20; // 如果上方空间不够，显示在下方
    
    tooltip.style.left = left + 'px';
    tooltip.style.top = top + 'px';
}

// Add interactive hover effects
document.querySelectorAll('.step').forEach(step => {
    step.addEventListener('click', function(e) {
        // 点击交互元素或先导化合物优化表单时不触发缩放，避免与表单操作冲突
        if (e.target.closest('a') || e.target.closest('button') || e.target.closest('input') || e.target.closest('select') || e.target.closest('label') || e.target.closest('.lead-opt-form')) {
            return;
        }
        this.style.transform = 'scale(0.95)';
        setTimeout(() => {
            this.style.transform = '';
        }, 150);
    });
});

// Animate phases on scroll
const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, { threshold: 0.1 });

document.querySelectorAll('.phase').forEach(phase => {
    phase.style.opacity = '0';
    phase.style.transform = 'translateY(30px)';
    phase.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    observer.observe(phase);
});


// ================= 内页导航栏滚动毛玻璃效果 =================
(function () {
    const header = document.querySelector('.home-header');
    if (header) {
        function updateHeaderScroll() {
            header.classList.toggle('scrolled', window.scrollY > 20);
        }
        window.addEventListener('scroll', updateHeaderScroll);
        updateHeaderScroll();
    }
})();


// ================= 研发平台页：Therapeutic Pipeline 点击跳转 =================
(function () {
    const drugTrack = document.querySelector('.drug-track[data-link]');
    if (drugTrack) {
        drugTrack.addEventListener('click', function (e) {
            if (e.target.closest('.drug-line')) return;
            window.location.href = drugTrack.dataset.link;
        });
    }
})();

// ================= 在研管线页：表格行点击跳转 =================
(function () {
    document.querySelectorAll('.data-table tbody tr[data-link]').forEach(function (row) {
        row.addEventListener('click', function () {
            window.location.href = row.dataset.link;
        });
    });
})();


/* ================= 页面功能脚本（元素守卫自动启用，中英共用） ================= */

var SINOTAR_REDUCED = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    || location.search.indexOf('rec=1') !== -1;
var SINOTAR_EN = document.documentElement.lang === 'en';

/* ---------- 首页：LQIP 高清 hero 后台加载并替换占位图 ---------- */
(function () {
    var bg = document.querySelector('.hero-bg');
    var link = document.querySelector('link[rel="preload"][as="image"]');
    if (!bg || !link) return;
    var hdImg = new Image();
    hdImg.onload = function () {
        bg.src = link.href;
        document.body.classList.add('hd-ready');
    };
    hdImg.src = link.href;
})();

/* ---------- 首页：开场动画（大字缩小为 kicker） ---------- */
(function () {
    var pre = document.getElementById('preloader');
    if (!pre) return;
    var slogan = pre.querySelector('.pre-slogan');
    var kicker = document.querySelector('.hero-kicker');
    var SKIP = document.documentElement.classList.contains('skip-intro');

    function fallback() {
        if (!document.body.contains(pre) || pre.classList.contains('morphing')) return;
        pre.classList.add('done');
        document.body.classList.add('intro-done');
        document.body.classList.add('kicker-on');
        setTimeout(function () { if (pre.parentNode) pre.remove(); }, 1000);
    }

    function morph() {
        if (!slogan || !kicker || pre.classList.contains('done') || pre.classList.contains('morphing')) return;
        try {
            var kr = kicker.getBoundingClientRect();
            var kStyle = window.getComputedStyle(kicker);
            var sFont = parseFloat(window.getComputedStyle(slogan).fontSize);
            var kFont = parseFloat(kStyle.fontSize);
            if (!kr.width || !sFont || !kFont) { fallback(); return; }

            var r = slogan.getBoundingClientRect();
            slogan.style.position = 'fixed';
            slogan.style.left = r.left + 'px';
            slogan.style.top = r.top + 'px';
            slogan.style.margin = '0';
            slogan.style.zIndex = '2';
            slogan.style.fontWeight = kStyle.fontWeight;
            slogan.getBoundingClientRect();

            var ease = '0.95s cubic-bezier(0.65, 0, 0.35, 1)';
            var finalH = r.height * (kFont / sFont);
            pre.classList.add('morphing');
            slogan.style.transition =
                'left ' + ease + ', top ' + ease + ', font-size ' + ease +
                ', letter-spacing 0.95s ease, color 0.95s ease, -webkit-text-fill-color 0.95s ease' +
                ', text-shadow 0.95s ease';
            slogan.style.left = (kr.left + 46) + 'px';
            slogan.style.top = (kr.top + kr.height / 2 - finalH / 2) + 'px';
            slogan.style.fontSize = kStyle.fontSize;
            slogan.style.letterSpacing = kStyle.letterSpacing;
            slogan.style.color = kStyle.color;
            slogan.style.webkitTextFillColor = kStyle.color;
            slogan.style.textShadow = 'none';

            document.body.classList.add('intro-done');

            setTimeout(function () {
                document.body.classList.add('kicker-on');
                slogan.style.visibility = 'hidden';
            }, 960);
            setTimeout(function () { if (pre.parentNode) pre.remove(); }, 1300);
        } catch (e) { fallback(); }
    }

    if (SINOTAR_REDUCED || SKIP) {
        if (pre.parentNode) pre.remove();
        document.body.classList.add('intro-done');
        document.body.classList.add('kicker-on');
    } else {
        try { sessionStorage.setItem('sinotar-intro', '1'); } catch (e) { /* file:// 等环境静默 */ }
        window.addEventListener('load', function () {
            setTimeout(morph, 2200);
        });
        setTimeout(fallback, 9000);
    }
})();

/* ---------- 研发平台：核心能力 Tab 切换 ---------- */
(function () {
    var tabs = document.querySelectorAll('.wk-tab');
    if (!tabs.length) return;
    var panels = document.querySelectorAll('.wk-panel');
    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            tabs.forEach(function (t) { t.classList.remove('is-active'); });
            tab.classList.add('is-active');
            panels.forEach(function (p) { p.hidden = p.id !== tab.getAttribute('aria-controls'); });
        });
    });
})();

/* ---------- 整屏平滑翻页（研发平台 / 企业愿景 / 关于我们） ---------- */
(function () {
    if (SINOTAR_REDUCED) return;

    var defs = null;
    if (document.getElementById('sec03')) {
        // 研发平台：03 → 04 → 标题与流程区（之后自由滚动）
        defs = [
            { sel: '#sec03', offset: 0 },
            { sel: '#sec04', offset: 0 },
            { sel: '.page-title', offset: 0 }
        ];
    } else if (document.getElementById('mission') && document.getElementById('vision')) {
        // 企业愿景：使命首屏 → 平台愿景 → 页脚
        defs = [
            { sel: '#mission', offset: 0 },
            { sel: '#vision', offset: 96 },
            { sel: '.site-footer', offset: 96 }
        ];
    } else if (document.getElementById('about-intro') && document.getElementById('about')) {
        // 关于我们：品牌首屏 → 01 企业简介（之后自由滚动）
        defs = [
            { sel: '#about-intro', offset: 0 },
            { sel: '#about', offset: 96 }
        ];
    }
    if (!defs) return;

    var stops = defs.map(function (d) {
        return { el: document.querySelector(d.sel), offset: d.offset };
    });
    if (stops.some(function (s) { return !s.el; })) return;

    var animating = false;

    function enabled() {
        return window.innerWidth > 900 && window.innerHeight >= 700;
    }

    function tops() {
        return stops.map(function (s) {
            return s.el.getBoundingClientRect().top + window.scrollY - s.offset;
        });
    }

    window.addEventListener('wheel', function (e) {
        if (!enabled()) return;
        if (animating) { e.preventDefault(); return; }
        if (Math.abs(e.deltaY) < 8) return;

        var y = window.scrollY, ts = tops(), i, target = -1;
        var last = ts[ts.length - 1];

        if (e.deltaY > 0) {
            if (y >= last - 40) return; // 已过最后一站，自由滚动
            for (i = 0; i < ts.length; i++) {
                if (ts[i] > y + 40) { target = ts[i]; break; }
            }
        } else {
            if (y > last + 40) return; // 自由区内部
            for (i = ts.length - 1; i >= 0; i--) {
                if (ts[i] < y - 40) { target = ts[i]; break; }
            }
        }
        if (target < 0) return;

        e.preventDefault();
        animating = true;
        window.scrollTo({ top: target, behavior: 'smooth' });
        setTimeout(function () { animating = false; }, 900);
    }, { passive: false });
})();

/* ---------- 下翻指示标：点击平滑滚动 + 滚出视口自动淡出 ---------- */
(function () {
    var cues = Array.prototype.slice.call(document.querySelectorAll('.scroll-cue'));
    if (!cues.length) return;

    function updateCues() {
        cues.forEach(function (cue) {
            var host = cue.parentElement;
            var gone = host.getBoundingClientRect().bottom < window.innerHeight * 0.5;
            cue.style.transition = 'opacity 0.3s ease';
            cue.style.opacity = gone ? '0' : '';
            cue.style.pointerEvents = gone ? 'none' : '';
        });
    }
    window.addEventListener('scroll', updateCues, { passive: true });
    updateCues();

    cues.forEach(function (cue) {
        cue.addEventListener('click', function (e) {
            e.preventDefault();
            cue.style.transition = 'opacity 0.2s ease';
            cue.style.opacity = '0';
            cue.style.pointerEvents = 'none';
            var target = document.querySelector(cue.getAttribute('href'));
            if (!target) return;
            // 整屏区块贴顶停靠，内容节避开固定导航栏
            var OFFSET = (target.classList.contains('pg-screen') || target.classList.contains('page-title')) ? 0 : 96;
            window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - OFFSET, behavior: 'smooth' });
        });
    });
})();

/* ---------- 关于我们：市场分析环形图 ---------- */
(function () {
    var containers = document.querySelectorAll('.donut-chart');
    if (!containers.length) return;

    var palettes = {
        incidence: ['#ef4444', '#ec4899', '#facc15', '#60a5fa', '#a3e635', '#84cc16', '#f43f5e', '#3b82f6', '#475569', '#8b5cf6', '#9ca3af'],
        mortality: ['#ef4444', '#84cc16', '#a3e635', '#14b8a6', '#1e3a8a', '#0f766e', '#60a5fa', '#22d3ee', '#4ade80', '#6366f1', '#65a30d']
    };

    var chartLabels = SINOTAR_EN ? {
        incidence: ['China', 'United States', 'India', 'Japan', 'Brazil', 'Germany', 'Russia', 'France', 'United Kingdom', 'Italy', 'Others'],
        mortality: ['China', 'India', 'United States', 'Japan', 'Brazil', 'Russia', 'Germany', 'Indonesia', 'France', 'United Kingdom', 'Others']
    } : {
        incidence: ['中国', '美国', '印度', '日本', '巴西', '德国', '俄罗斯', '法国', '英国', '意大利', '其他'],
        mortality: ['中国', '印度', '美国', '日本', '巴西', '俄罗斯', '德国', '印度尼西亚', '法国', '英国', '其他']
    };

    var CHINA = SINOTAR_EN ? 'China' : '中国';
    var LOAD_FAIL = SINOTAR_EN
        ? 'Chart failed to load. Please check your connection and refresh.'
        : '图表加载失败，请检查网络连接后刷新。';

    var rawValues = {
        incidence: [4568754, 2281658, 1324413, 1028658, 592212, 628519, 591371, 467965, 457960, 415269, 6936010],
        mortality: [3002899, 851678, 612990, 420124, 260948, 312127, 252065, 234511, 195621, 179645, 3647128]
    };

    function buildSeries(key) {
        return chartLabels[key].map(function (name, i) {
            return {
                value: rawValues[key][i],
                name: name,
                itemStyle: { color: palettes[key][i] },
                selected: name === CHINA
            };
        });
    }

    function render(container) {
        var key = container.dataset.chart;
        if (typeof echarts === 'undefined') {
            container.textContent = LOAD_FAIL;
            return;
        }
        if (!rawValues[key]) return;

        var chart = echarts.init(container, null, { renderer: 'svg' });
        chart.setOption({
            tooltip: {
                trigger: 'item',
                backgroundColor: 'rgba(15, 23, 42, 0.92)',
                borderColor: '#334155',
                textStyle: { color: '#e2e8f0' },
                formatter: function (p) {
                    return p.name + '<br/>' + p.value.toLocaleString('en-US') + ' (' + p.percent + '%)';
                }
            },
            series: [{
                type: 'pie',
                radius: ['40%', '66%'],
                center: ['50%', '50%'],
                avoidLabelOverlap: true,
                minShowLabelAngle: 0,
                itemStyle: {
                    borderColor: 'rgba(15, 23, 42, 0.9)',
                    borderWidth: 2
                },
                label: {
                    show: true,
                    position: 'outside',
                    formatter: function (p) {
                        return p.name + '\n' + p.value.toLocaleString('en-US') + ' (' + p.percent + '%)';
                    },
                    color: '#e2e8f0',
                    fontSize: 11,
                    lineHeight: 13
                },
                labelLine: {
                    show: true,
                    length: 12,
                    length2: 10,
                    lineStyle: { color: '#94a3b8' }
                },
                emphasis: {
                    itemStyle: {
                        shadowBlur: 16,
                        shadowColor: 'rgba(255, 255, 255, 0.35)'
                    },
                    label: {
                        fontSize: 13,
                        fontWeight: 'bold'
                    }
                },
                selectedMode: 'single',
                selectedOffset: 10,
                data: buildSeries(key)
            }]
        });
        return chart;
    }

    var charts = [];
    containers.forEach(function (container) {
        var chart = render(container);
        if (chart) charts.push(chart);
    });

    window.addEventListener('resize', function () {
        charts.forEach(function (chart) { chart.resize(); });
    });
})();

/* ---------- 关于我们：宣传片清晰度自适应 + 空闲预缓冲 ---------- */
(function () {
    var video = document.querySelector('.promo-video');
    if (!video) return;
    var source = video.querySelector('source');
    if (!source) return;
    var url1080 = source.getAttribute('src').replace('-720.mp4', '-1080.mp4');

    var started = false;
    video.addEventListener('play', function () { started = true; }, { once: true });

    function measure() {
        var t0 = performance.now();
        // 拉取前 1.5MB 测实际吞吐（Range 请求，顺便预热缓存）
        fetch(url1080, { headers: { Range: 'bytes=0-1572863' } })
            .then(function (r) { return r.blob(); })
            .then(function (b) {
                var mbps = (b.size * 8 / 1e6) / ((performance.now() - t0) / 1000);
                // ≥3Mbps 且用户还没开始播放 → 升级 1080p 源
                if (mbps >= 3 && !started) {
                    video.src = url1080;
                }
            })
            .catch(function () { /* 测速失败保持 720p */ })
            .then(function () {
                // 无论快慢，后台开始缓冲选定源，点击播放时基本秒开
                if (!started) {
                    video.preload = 'auto';
                    video.load();
                }
            });
    }

    // 页面加载完成后立即测速并预缓冲，尽量压缩冷启动窗口
    if (document.readyState === 'complete') {
        setTimeout(measure, 300);
    } else {
        window.addEventListener('load', function () { setTimeout(measure, 300); });
    }
})();

/* ---------- 联系我们：复制邮箱 ---------- */
(function () {
    var copyBtn = document.getElementById('copy-email');
    if (!copyBtn) return;

    var T = SINOTAR_EN
        ? { ok: 'Copied', idle: 'Copy Email', fail: 'Copy failed' }
        : { ok: '已复制', idle: '复制邮箱', fail: '复制失败' };

    copyBtn.addEventListener('click', function () {
        var email = 'support@sinotaraipharm.com';
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(email).then(function () {
                copyBtn.textContent = T.ok;
                setTimeout(function () { copyBtn.textContent = T.idle; }, 1500);
            }, function () {
                copyBtn.textContent = T.fail;
            });
        } else {
            var input = document.createElement('input');
            input.value = email;
            document.body.appendChild(input);
            input.select();
            try {
                document.execCommand('copy');
                copyBtn.textContent = T.ok;
                setTimeout(function () { copyBtn.textContent = T.idle; }, 1500);
            } catch (err) {
                copyBtn.textContent = T.fail;
            }
            document.body.removeChild(input);
        }
    });
})();
