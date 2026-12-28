/**
 * Add archived test cases to AtCoder problem statement pages.
 * Test cases are fetched from the archive and rendered below the sample cases
 * based on the user's popup settings.
 */
let { contest, problemID } = getProblemInfo();
contest = mappingForTestCase[contest] ?? contest;

(async () => {
    const userSettings = await getUserSettings();
    // Add download all test cases button
    const allTestCasesSz = await sizeOfAllTestCases(contest, problemID);
    if (allTestCasesSz === 0) return;

    if (userSettings.showDownloadTestcasesButton) {
        const downloadButton = new DOMParser().parseFromString(
            `<button class="btn btn-default btn-sm" id="dltc">Download all test cases (${humanReadable(allTestCasesSz)})</button>`,
            'text/html',
        ).body.firstChild;
        document.querySelector('span.h2').appendChild(downloadButton);
        downloadButton.onclick = async () => {
            downloadButton.disabled = true;
            downloadButton.textContent += '⌛';
            await downloadAllTestCases(contest, problemID);
            await sleep(2000);
            downloadButton.textContent = downloadButton.textContent.replace('⌛', '');
            downloadButton.disabled = false;
        };
    }

    // confirm before loading all of test cases if they are too large.
    const testCasesSzInBytes = await sizeOfTestCasesByUserSettings(contest, problemID);
    if (testCasesSzInBytes > LARGE_SIZE_IN_BYTES) {
        if (
            !window.confirm(
                `The size of all the test cases is too large (${humanReadable(testCasesSzInBytes)}). Loading all of them might make your browser crash. Still load?`,
            )
        ) {
            return;
        }
    }

    // Add testcase to the test case section
    const taskStatement = document.getElementById('task-statement');
    const testcases = await fetchTestCasesByUserSettings(contest, problemID);
    // AtCoder's first "Copy" button on screen: the ones of the other language are hidden.
    const copyButton = Array.from(document.querySelectorAll('span[data-toggle="tooltip"]')).find(
        (button) => button.offsetHeight > 0,
    );
    const tooltipTop = -(copyButton?.offsetHeight ?? 0);
    testcases.forEach((tc) => {
        if (tc.isSample()) return;

        const inputElement = `
            <hr>
            <div class="part">
                <section style="position:relative">
                    <div class="tooltip fade top in" role="tooltip" style="display: none; position: absolute; top: ${tooltipTop}px" id="tooltip_copy_input_${tc.txtfile}">
                        <div class="tooltip-arrow" style="left: 50%"></div>
                        <div class="tooltip-inner">Copied!</div>
                    </div>
                    <h3>${tc.inputname}
                        <span class="btn btn-default btn-sm btn-copy ml-1" id="copy_input_${tc.txtfile}">
                            Copy
                        </span>
                    </h3>
                    <div class="div-btn-copy">
                        <div class="tooltip fade top in" role="tooltip" style="display: none; position: absolute; bottom: 0; right: -6px" id="tooltip_pre_input_${tc.txtfile}">
                            <div class="tooltip-arrow" style="left: 50%"></div>
                            <div class="tooltip-inner">Copied!</div>
                        </div>
                        <span class="btn-copy btn-pre" id="copy_input_2_${tc.txtfile}">
                            Copy
                        </span>
                    </div>
                    <pre>${tc.input}</pre>
                </section>
            </div>`;

        taskStatement.insertAdjacentHTML('beforeend', inputElement);
        // set position for Copied! tooltip
        const copyInputButton = document.getElementById(`copy_input_${tc.txtfile}`);
        // Add event to copy button
        copyInputButton.onclick = async () => {
            const copiedInputTooltip = document.getElementById(`tooltip_copy_input_${tc.txtfile}`);
            copiedInputTooltip.style.left = `${copyInputButton.offsetLeft - 5}px`;
            copiedInputTooltip.style.display = '';
            await copyToClipboard(tc.input);
            setTimeout(() => {
                copiedInputTooltip.style.display = 'none';
            }, 700);
        };
        // binding event for the second copy button
        const preInputTooltip = document.getElementById(`tooltip_pre_input_${tc.txtfile}`);
        const copyInputButton2 = document.getElementById(`copy_input_2_${tc.txtfile}`);
        copyInputButton2.onclick = async () => {
            await copyToClipboard(tc.input);
            preInputTooltip.style.display = '';
            setTimeout(() => {
                preInputTooltip.style.display = 'none';
            }, 700);
        };

        const outputElement = `
            <div class="part">
                <section style="position:relative">
                    <div class="tooltip fade top in" role="tooltip" style="display: none; position: absolute; top: ${tooltipTop}px" id="tooltip_copy_output_${tc.txtfile}">
                        <div class="tooltip-arrow" style="left: 50%"></div>
                        <div class="tooltip-inner">Copied!</div>
                    </div>
                    <h3>${tc.outputname}
                        <span class="btn btn-default btn-sm btn-copy ml-1" id="copy_output_${tc.txtfile}">
                            Copy
                        </span>
                    </h3>
                    <div class="div-btn-copy">
                        <div class="tooltip fade top in" role="tooltip" style="display: none; position: absolute; bottom: 0; right: -6px" id="tooltip_pre_output_${tc.txtfile}">
                            <div class="tooltip-arrow" style="left: 50%"></div>
                            <div class="tooltip-inner">Copied!</div>
                        </div>
                        <span class="btn-copy btn-pre" id="copy_output_2_${tc.txtfile}">
                            Copy
                        </span>
                    </div>
                    <pre>${tc.output}</pre>
                </section>
            </div>`;
        taskStatement.insertAdjacentHTML('beforeend', outputElement);
        // set position for Copied! tooltip
        const copiedOutputTooltip = document.getElementById(`tooltip_copy_output_${tc.txtfile}`);
        const copyOutputButton = document.getElementById(`copy_output_${tc.txtfile}`);
        copiedOutputTooltip.style.left = `${copyOutputButton.offsetLeft - 5}px`;
        copiedOutputTooltip.style.display = 'none';
        // Add event to copy button
        copyOutputButton.onclick = async () => {
            copiedOutputTooltip.style.display = '';
            await copyToClipboard(tc.output);
            setTimeout(() => {
                copiedOutputTooltip.style.display = 'none';
            }, 500);
        };
        // binding event for the second copy button
        const preOutputTooltip = document.getElementById(`tooltip_pre_output_${tc.txtfile}`);
        const copyOutputButton2 = document.getElementById(`copy_output_2_${tc.txtfile}`);
        copyOutputButton2.onclick = async () => {
            await copyToClipboard(tc.output);
            preOutputTooltip.style.display = '';
            setTimeout(() => {
                preOutputTooltip.style.display = 'none';
            }, 700);
        };
    });
})();
