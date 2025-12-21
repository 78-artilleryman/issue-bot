require("dotenv").config();
const { Client, GatewayIntentBits } = require("discord.js");
const axios = require("axios");
const express = require("express");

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

// 실제 이름과 GitHub 아이디 매핑
const nameToGithub = {
  윤병현: "78-artilleryman",
  정성호: "SeongHo5356",
  홍준혁: "Joon9750",
  김규태: "dasosann",
};

const PREFIX_FRONT = "! 프론트 이슈 등록";
const PREFIX_BACK = "! 백엔드 이슈 등록";

// GitHub에서 이슈 템플릿 가져오기
async function fetchIssueTemplate(owner, repo) {
  try {
    // .github/ISSUE_TEMPLATE/ 폴더에서 템플릿 파일들 조회
    const response = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}/contents/.github/ISSUE_TEMPLATE`,
      {
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
      }
    );

    // 첫 번째 템플릿 파일 선택 (여러 개가 있을 경우)
    if (response.data && response.data.length > 0) {
      const templateFile = response.data[0];

      // 템플릿 파일 내용 가져오기
      const contentResponse = await axios.get(templateFile.download_url);
      return contentResponse.data;
    }
  } catch (error) {
    console.log(`템플릿을 찾을 수 없습니다: ${owner}/${repo}`);
    return null;
  }
  return null;
}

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

  // '!' + '프론트 이슈 등록' 또는 '백엔드 이슈 등록' 이후 파싱
  const text = content
    .slice(repoKey === "frontend" ? PREFIX_FRONT.length : PREFIX_BACK.length)
    .trim();

  // '|' 로 제목, 내용, 담당자 분리
  const parts = text
    .split("|")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const title = parts[0] || "";
  const issueContent = parts[1] || "";
  const assigneesText = parts[2] || "";

  // 디버깅 로그
  console.log("=== 파싱 결과 ===");
  console.log("전체 텍스트:", text);
  console.log("분리된 부분들:", parts);
  console.log("제목:", title);
  console.log("내용:", issueContent);
  console.log("담당자:", assigneesText);
  console.log("===============");

  if (!title) {
    message.reply(
      "이슈 제목을 입력해주세요.\n예시:\n`! 프론트 이슈 등록 | 로그인 오류`\n`! 프론트 이슈 등록 | 로그인 오류 | 버튼 클릭이 안됩니다 | 윤병현,정성호`\n`! 백엔드 이슈 등록 | API 오류 | 응답이 느립니다 | 김규태`"
    );
    return;
  }

  // 담당자 파싱 (실제 이름 또는 GitHub 사용자명)
  const assignees = assigneesText
    ? assigneesText
        .split(",")
        .map((name) => name.trim())
        .filter((name) => name.length > 0)
        .map((name) => {
          // 실제 이름이면 GitHub 아이디로 변환, 아니면 그대로 사용
          return nameToGithub[name] || name;
        })
    : [];

  const { owner, repo } = repos[repoKey];

  try {
    // GitHub에서 이슈 템플릿 가져오기
    let template = null;
    let body = "";

    try {
      template = await fetchIssueTemplate(owner, repo);
    } catch (templateError) {
      console.log("템플릿 가져오기 실패:", templateError.message);
    }

    // 이슈 본문 구성
    if (template) {
      // 템플릿이 있으면 템플릿 사용
      body = template;
      if (issueContent) {
        // 프론트엔드의 경우 "상세 설명" 섹션에 내용 삽입
        if (repoKey === "frontend") {
          // 여러 가지 패턴으로 시도해서 치환
          const patterns = [
            "## 📝 상세 설명\n<!-- 이슈에 대한 구체적인 설명을 작성해주세요 -->",
            "## 📝 상세 설명\n<!-- 이슈에 대한 구체적인 설명을 작성해주세요-->",
            "## 📝 상세 설명\n<!--이슈에 대한 구체적인 설명을 작성해주세요-->",
            "## 📝 상세 설명",
          ];

          let replaced = false;
          for (const pattern of patterns) {
            if (body.includes(pattern)) {
              body = body.replace(pattern, `## 📝 상세 설명\n${issueContent}`);
              replaced = true;
              break;
            }
          }

          // 패턴을 찾지 못한 경우 끝에 추가
          if (!replaced) {
            body += `\n\n## 📝 상세 설명\n${issueContent}`;
          }
        } else {
          // 백엔드는 기존 방식대로 템플릿 뒤에 추가
          body += `\n\n## 추가 정보\n${issueContent}`;
        }
      }
    } else if (issueContent) {
      // 템플릿이 없으면 사용자 입력 내용만 사용
      body = issueContent;
    }

    const issueData = {
      title,
      body,
    };

    // 담당자가 지정된 경우 추가
    if (assignees.length > 0) {
      issueData.assignees = assignees;
    }

    const response = await axios.post(
      `https://api.github.com/repos/${owner}/${repo}/issues`,
      issueData,
      {
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
      }
    );

    let replyMessage = `이슈가 성공적으로 생성되었습니다! [#${response.data.number}](${response.data.html_url})`;

    if (assignees.length > 0) {
      // 원래 입력된 이름들과 변환된 GitHub 아이디들을 함께 표시
      const originalNames = assigneesText
        .split(",")
        .map((name) => name.trim())
        .filter((name) => name.length > 0);

      const assigneeInfo = originalNames.map((originalName, index) => {
        const githubId = assignees[index];
        return nameToGithub[originalName]
          ? `${originalName}(${githubId})`
          : githubId;
      });

      replyMessage += `\n담당자: ${assigneeInfo.join(", ")}`;
    }

    // 템플릿 적용 여부 표시
    if (template) {
      replyMessage += `\n📋 이슈 템플릿이 적용되었습니다.`;
    }

    message.reply(replyMessage);
  } catch (error) {
    console.error(error.response?.data || error.message);

    let errorMessage = "이슈 생성 중 오류가 발생했습니다.";

    // GitHub API 에러 응답에서 담당자 관련 오류 확인
    if (error.response?.data?.errors) {
      const assigneeError = error.response.data.errors.find(
        (err) => err.field === "assignees" || err.code === "invalid"
      );
      if (assigneeError) {
        errorMessage +=
          "\n담당자 이름 또는 GitHub 사용자명이 올바른지 확인해주세요.";
        errorMessage += "\n사용 가능한 이름: 윤병현, 정성호, 홍준혁, 김규태";
      }
    } else {
      errorMessage += " 토큰 권한과 레포 정보가 정확한지 확인해주세요.";
    }

    message.reply(errorMessage);
  }
});

// Express 서버 설정 (Render 포트 바인딩용)
const app = express();
const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.json({ status: "ok", message: "Discord Bot is running" });
});

app.get("/health", (req, res) => {
  res.json({ status: "healthy", uptime: process.uptime() });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

// Discord 봇 로그인
client.login(DISCORD_TOKEN);
