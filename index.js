require("dotenv").config();
const { Client, GatewayIntentBits } = require("discord.js");
const axios = require("axios");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

const repos = {
  frontend: {
    owner: "X-Kusitms-1",
    repo: "ZIGHANG_ENTERPRISE_PROJECT_FE",
  },
  backend: {
    owner: "X-Kusitms-1",
    repo: "ZIGHANG_ENTERPRISE_PROJECT_BE",
  },
};

const PREFIX_FRONT = "! 프론트 이슈생성";
const PREFIX_BACK = "! 백엔드 이슈생성";

client.on("ready", () => {
  console.log(`Logged in as ${client.user.tag}!`);
});

client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  const content = message.content.trim();

  let repoKey = null;
  if (content.startsWith(PREFIX_FRONT)) repoKey = "frontend";
  else if (content.startsWith(PREFIX_BACK)) repoKey = "backend";
  else return;

  // '!' + '프론트 이슈생성' 또는 '백엔드 이슈생성' 이후 파싱
  const text = content
    .slice(repoKey === "frontend" ? PREFIX_FRONT.length : PREFIX_BACK.length)
    .trim();

  // '|' 로 제목 분리, 내용은 선택사항으로 빈 문자열 가능
  const parts = text.split("|");
  const title = parts[1] ? parts[1].trim() : parts[0].trim();
  const body = parts[1] ? "" : "";

  if (!title) {
    message.reply(
      "이슈 제목을 `|` 뒤에 입력해주세요.\n예시: `! 프론트 이슈생성 | 로그인 오류`"
    );
    return;
  }

  const { owner, repo } = repos[repoKey];

  try {
    const response = await axios.post(
      `https://api.github.com/repos/${owner}/${repo}/issues`,
      {
        title,
        body,
      },
      {
        headers: {
          Authorization: `token ${GITHUB_TOKEN}`,
          Accept: "application/vnd.github.v3+json",
        },
      }
    );

    message.reply(
      `이슈가 성공적으로 생성되었습니다! [#${response.data.number}](${response.data.html_url})`
    );
  } catch (error) {
    console.error(error.response?.data || error.message);
    message.reply(
      "이슈 생성 중 오류가 발생했습니다. 토큰 권한과 레포 정보가 정확한지 확인해주세요."
    );
  }
});

client.login(DISCORD_TOKEN);
