// Miscellaneous - メモアプリ

class MemoApp {
    constructor() {
        this.memos = this.loadMemos();
        this.dailyLimit = this.loadDailyLimit();
        this.currentMemoId = null;

        this.init();
    }

    init() {
        // タブ切り替え
        document.querySelectorAll('.tab-button').forEach(button => {
            button.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });

        // 太字ボタン
        document.getElementById('bold-btn').addEventListener('click', () => this.toggleBold());

        // 保存ボタン
        document.getElementById('save-btn').addEventListener('click', () => this.saveMemo());

        // クリアボタン
        document.getElementById('clear-btn').addEventListener('click', () => this.clearForm());

        // 初期表示
        this.updateDailyLimitDisplay();
        this.renderMemosList();
        this.updateSaveButtonState();

        // リミットチェック（日付が変わった時のため）
        setInterval(() => this.checkAndResetDailyLimit(), 60000); // 1分ごと
    }

    // タブ切り替え
    switchTab(tabName) {
        // タブボタンの切り替え
        document.querySelectorAll('.tab-button').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // タブコンテンツの切り替え
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tabName}-tab`).classList.add('active');

        // ホームタブに切り替えた時はメモ一覧を更新
        if (tabName === 'home') {
            this.renderMemosList();
        }
    }

    // 太字切り替え
    toggleBold() {
        document.execCommand('bold', false, null);
        document.getElementById('contents').focus();
    }

    // 日本時間の今日の日付を取得 (YYYY-MM-DD)
    getJapanToday() {
        const now = new Date();
        // UTCから日本時間(UTC+9)に変換
        const japanTime = new Date(now.getTime() + (9 * 60 * 60 * 1000));
        const year = japanTime.getUTCFullYear();
        const month = String(japanTime.getUTCMonth() + 1).padStart(2, '0');
        const day = String(japanTime.getUTCDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    // 日次制限のチェックとリセット
    checkAndResetDailyLimit() {
        const today = this.getJapanToday();

        if (this.dailyLimit.date !== today) {
            // 日付が変わったらリセット
            this.dailyLimit = {
                date: today,
                count: 0
            };
            this.saveDailyLimit();
            this.updateDailyLimitDisplay();
            this.updateSaveButtonState();
        }
    }

    // 残り枚数の更新
    updateDailyLimitDisplay() {
        this.checkAndResetDailyLimit();
        const remaining = Math.max(0, 5 - this.dailyLimit.count);
        document.getElementById('remaining-count').textContent = remaining;
    }

    // 保存ボタンの状態更新
    updateSaveButtonState() {
        const saveBtn = document.getElementById('save-btn');
        const remaining = Math.max(0, 5 - this.dailyLimit.count);

        if (remaining <= 0) {
            saveBtn.disabled = true;
            saveBtn.textContent = '本日の制限に達しました';
        } else {
            saveBtn.disabled = false;
            saveBtn.textContent = '保存';
        }
    }

    // メモの保存
    saveMemo() {
        const title = document.getElementById('title').value.trim();
        const contentsElement = document.getElementById('contents');
        const contents = contentsElement.innerHTML.trim();

        // バリデーション
        if (!title) {
            this.showMessage('タイトルを入力してください', 'error');
            return;
        }

        if (!contents || contents === '<br>') {
            this.showMessage('本文を入力してください', 'error');
            return;
        }

        // 日次制限チェック
        this.checkAndResetDailyLimit();
        if (this.dailyLimit.count >= 5) {
            this.showMessage('本日の作成制限（5枚）に達しました', 'error');
            return;
        }

        // メモの作成
        const memo = {
            id: Date.now(),
            title: title,
            contents: contents,
            createdAt: new Date().toISOString()
        };

        this.memos.unshift(memo); // 新しいものを先頭に
        this.dailyLimit.count++;

        this.saveMemos();
        this.saveDailyLimit();
        this.updateDailyLimitDisplay();
        this.updateSaveButtonState();

        this.showMessage('メモを保存しました', 'success');
        this.clearForm();

        // 3秒後にホームタブに切り替え
        setTimeout(() => {
            this.switchTab('home');
        }, 1500);
    }

    // フォームのクリア
    clearForm() {
        document.getElementById('title').value = '';
        document.getElementById('contents').innerHTML = '';
        this.hideMessage();
    }

    // メッセージ表示
    showMessage(text, type) {
        const messageEl = document.getElementById('message');
        messageEl.textContent = text;
        messageEl.className = `message ${type}`;
        messageEl.style.display = 'block';
    }

    // メッセージ非表示
    hideMessage() {
        const messageEl = document.getElementById('message');
        messageEl.style.display = 'none';
    }

    // メモ一覧の表示
    renderMemosList() {
        const listContainer = document.getElementById('memos-list');

        if (this.memos.length === 0) {
            listContainer.innerHTML = `
                <div class="empty-state">
                    <p>まだメモがありません</p>
                    <p>「作成」タブから新しいメモを作成してください</p>
                </div>
            `;
            return;
        }

        listContainer.innerHTML = this.memos.map(memo => {
            const preview = this.getTextPreview(memo.contents, 15);
            const date = new Date(memo.createdAt).toLocaleString('ja-JP');

            return `
                <div class="memo-card" data-memo-id="${memo.id}">
                    <div class="memo-card-title">${this.escapeHtml(memo.title)}</div>
                    <div class="memo-card-preview">${preview}</div>
                    <div class="memo-card-date">${date}</div>
                </div>
            `;
        }).join('');

        // カードクリックイベント
        listContainer.querySelectorAll('.memo-card').forEach(card => {
            card.addEventListener('click', (e) => {
                const memoId = parseInt(card.dataset.memoId);
                this.showMemoDetail(memoId);
            });
        });
    }

    // テキストプレビューの取得（HTMLタグを除去して最初の15文字）
    getTextPreview(html, length) {
        const temp = document.createElement('div');
        temp.innerHTML = html;
        const text = temp.textContent || temp.innerText || '';
        return text.substring(0, length) + (text.length > length ? '...' : '');
    }

    // HTMLエスケープ
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // メモ詳細表示
    showMemoDetail(memoId) {
        const memo = this.memos.find(m => m.id === memoId);
        if (!memo) return;

        this.currentMemoId = memoId;

        // モーダルを作成
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.id = 'memo-modal';

        const date = new Date(memo.createdAt).toLocaleString('ja-JP');

        modal.innerHTML = `
            <div class="modal-content">
                <button class="modal-close">&times;</button>
                <div class="modal-title">${this.escapeHtml(memo.title)}</div>
                <div class="modal-body">${memo.contents}</div>
                <div class="modal-footer">
                    <div class="modal-date">${date}</div>
                    <button class="btn-delete">削除</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 閉じるボタン
        modal.querySelector('.modal-close').addEventListener('click', () => {
            this.closeModal();
        });

        // モーダル外クリックで閉じる
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeModal();
            }
        });

        // 削除ボタン
        modal.querySelector('.btn-delete').addEventListener('click', () => {
            if (confirm('このメモを削除しますか？')) {
                this.deleteMemo(memoId);
                this.closeModal();
            }
        });
    }

    // モーダルを閉じる
    closeModal() {
        const modal = document.getElementById('memo-modal');
        if (modal) {
            modal.remove();
        }
        this.currentMemoId = null;
    }

    // メモの削除
    deleteMemo(memoId) {
        this.memos = this.memos.filter(m => m.id !== memoId);
        this.saveMemos();
        this.renderMemosList();
    }

    // LocalStorageからメモを読み込み
    loadMemos() {
        try {
            const data = localStorage.getItem('miscellaneous_memos');
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Failed to load memos:', e);
            return [];
        }
    }

    // LocalStorageにメモを保存
    saveMemos() {
        try {
            localStorage.setItem('miscellaneous_memos', JSON.stringify(this.memos));
        } catch (e) {
            console.error('Failed to save memos:', e);
            alert('メモの保存に失敗しました');
        }
    }

    // LocalStorageから日次制限を読み込み
    loadDailyLimit() {
        try {
            const data = localStorage.getItem('miscellaneous_daily_limit');
            const limit = data ? JSON.parse(data) : { date: this.getJapanToday(), count: 0 };

            // 日付チェック
            if (limit.date !== this.getJapanToday()) {
                return { date: this.getJapanToday(), count: 0 };
            }

            return limit;
        } catch (e) {
            console.error('Failed to load daily limit:', e);
            return { date: this.getJapanToday(), count: 0 };
        }
    }

    // LocalStorageに日次制限を保存
    saveDailyLimit() {
        try {
            localStorage.setItem('miscellaneous_daily_limit', JSON.stringify(this.dailyLimit));
        } catch (e) {
            console.error('Failed to save daily limit:', e);
        }
    }
}

// アプリ初期化
document.addEventListener('DOMContentLoaded', () => {
    new MemoApp();
});
