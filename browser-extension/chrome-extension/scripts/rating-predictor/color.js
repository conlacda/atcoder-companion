class Color {
    static ratingColors = [
        [0, 399, 'user-gray'],
        [400, 799, 'user-brown'],
        [800, 1199, 'user-green'],
        [1200, 1599, 'user-cyan'],
        [1600, 1999, 'user-blue'],
        [2000, 2399, 'user-yellow'],
        [2400, 2799, 'user-orange'],
        [2800, 10000, 'user-red'],
    ];

    static rating(rating) {
        const span = document.createElement('span');
        span.textContent = rating;
        const range = this.ratingColors.find(([min, max]) => min <= rating && rating <= max);
        if (range) {
            span.className = range[2];
            span.style.fontWeight = 'bold';
        }
        return span;
    }

    static diff(change) {
        if (!Number.isFinite(change))
            return '-';

        const span = document.createElement('span');
        span.style.fontWeight = 'bold';
        if (change === 0) {
            span.className = 'user-gray';
            span.textContent = '±0';
        } else {
            span.style.color = change > 0 ? 'green' : 'gray';
            span.textContent = change > 0 ? `+${change}` : change;
        }
        return span;
    }

    static colorChange(oldRating, newRating) {
        const change = newRating - oldRating;
        if (!Number.isFinite(change) || change === 0)
            return '-';

        const arrow = document.createElement('strong');
        arrow.textContent = change > 0 ? '↗' : '↘';
        const result = document.createDocumentFragment();
        result.append(this.rating(oldRating), arrow, this.rating(newRating));
        return result;
    }
}
