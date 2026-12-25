"use strict";
// The toolbox for LINE OpenChat

// Import modules
const {getMust} = require("../config");
const {useCache} = require("../init/cache");

const axios = require("axios");
const cheerio = require("cheerio");

// Read config
const userAgent = getMust("FREYA_CHEERIO_USER_AGENT");

// Define the page fetcher
const fetchPage = async (pageUrl, options = {}) => {
    const {isFlush = false, ...requestOptions} = options;
    const cache = useCache();
    if (cache.has(pageUrl) && !isFlush) {
        return cheerio.load(cache.get(pageUrl));
    }

    const response = await axios.get(pageUrl, {
        ...requestOptions,
        headers: {
            "user-agent": userAgent,
            ...requestOptions.headers,
        },
        responseType: "text",
    });

    const html = response.data;
    cache.set(pageUrl, html);
    return cheerio.load(html);
};

/**
 * Check if the URL is a valid LINE OpenChat URL.
 * @param {string} pageUrl - The URL to check.
 * @return {boolean} - The result.
 */
function isValidTicketPageUrl(pageUrl) {
    const validPrefixes = [
        "https://line.me/ti/g2/",
        "https://line.me/R/ti/g2/",
        "https://line.naver.jp/ti/g2/",
        "https://line.naver.jp/R/ti/g2/",
    ];
    return validPrefixes.some(
        (prefix) => pageUrl.startsWith(prefix),
    );
}

/**
 * Parse the ticket page of LINE OpenChat (LINE Square for Taiwan, Group v2).
 * @param {string} pageUrl - The URL of the ticket page.
 * @param {boolean} isFlush - Flush the cache or not.
 * @return {Promise<Object>} - The parsed data.
 */
async function parseTicketPage(pageUrl, isFlush = false) {
    // Check the URL
    if (!isValidTicketPageUrl(pageUrl)) {
        throw new Error("invalid page url");
    }

    // Fetch the page
    const $ = await fetchPage(pageUrl, {isFlush});
    const texts = $("*[class$='Txt']");

    // Required fields
    const label = (
        $(".MdMN04Txt").first().text() ||
        texts.eq(0).text() ||
        $("meta[property='og:title']").attr("content") ||
        ""
    ).trim();
    const membersRaw = (
        $(".MdMN05Txt").first().text() ||
        texts.eq(1).text() ||
        ""
    );

    // Check the page structure
    if (!label || !membersRaw) {
        throw new Error("invalid page structure");
    }

    const members = parseInt(
        membersRaw.replace(/[^0-9]/g, "") || -1, 10,
    );

    // Check the required fields
    if (members < 1) {
        throw new Error("invalid member count");
    }

    // Optional fields
    const description = (
        $(".MdMN06Desc").first().text() ||
        $("*[class$='Desc']").first().text() ||
        $("meta[property='og:description']").attr("content") ||
        $("meta[name='description']").attr("content") ||
        ""
    ).trim();
    const inners = $("*[class$='Inner']");
    const bgCss = (
        $(".mdMN03Inner").first().css("background-image") ||
        inners.eq(0).css("background-image")
    );
    const backgroundImage = (
        bgCss?.replace(/url\(['"]?(.*?)['"]?\)/, "$1") ||
        $(".mdMN01Img img").first().attr("src") ||
        ""
    ).trim();

    // Return the parsed data
    return {
        label,
        members,
        description,
        backgroundImage,
        pageUrl,
    };
}

module.exports = {
    isValidTicketPageUrl,
    parseTicketPage,
};
