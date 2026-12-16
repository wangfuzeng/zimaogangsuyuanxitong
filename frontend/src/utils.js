/**
 * 展示层格式化工具
 */

export function geshihuaShijian(shijianchuo, jian = false) {
    if (!shijianchuo) {
        return '—';
    }
    const riqi = new Date(Number(shijianchuo));
    const bu = (shuzi) => String(shuzi).padStart(2, '0');
    const riqiBu = `${riqi.getFullYear()}-${bu(riqi.getMonth() + 1)}-${bu(riqi.getDate())}`;
    const shijianBu = `${bu(riqi.getHours())}:${bu(riqi.getMinutes())}:${bu(riqi.getSeconds())}`;
    return jian ? shijianBu : `${riqiBu} ${shijianBu}`;
}

export function xiangduiShijian(shijianchuo) {
    if (!shijianchuo) {
        return '—';
    }
    const chazhi = Date.now() - Number(shijianchuo);
    if (chazhi < 60 * 1000) {
        return '刚刚';
    }
    if (chazhi < 60 * 60 * 1000) {
        return `${Math.floor(chazhi / 60000)} 分钟前`;
    }
    if (chazhi < 24 * 60 * 60 * 1000) {
        return `${Math.floor(chazhi / 3600000)} 小时前`;
    }
    return `${Math.floor(chazhi / 86400000)} 天前`;
}

export function duanHash(hash, changdu = 12) {
    if (!hash) {
        return '—';
    }
    if (hash.length <= changdu * 2) {
        return hash;
    }
    return `${hash.slice(0, changdu)}…${hash.slice(-6)}`;
}

export function geshihuaDaxiao(zijie) {
    if (!zijie && zijie !== 0) {
        return '—';
    }
    if (zijie < 1024) {
        return `${zijie} B`;
    }
    if (zijie < 1024 * 1024) {
        return `${(zijie / 1024).toFixed(1)} KB`;
    }
    return `${(zijie / 1024 / 1024).toFixed(2)} MB`;
}

export function fuzhi(wenben, tishiHanshu) {
    if (!wenben) {
        return;
    }
    if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(wenben).then(() => tishiHanshu?.('已复制到剪贴板'));
        return;
    }
    const shuru = document.createElement('textarea');
    shuru.value = wenben;
    document.body.appendChild(shuru);
    shuru.select();
    document.execCommand('copy');
    document.body.removeChild(shuru);
    tishiHanshu?.('已复制到剪贴板');
}
