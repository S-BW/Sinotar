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
