// 게임을 추가할 때 아래 배열에 고유한 id, name, sections를 가진 항목 하나를 넣으세요.
// sections에 제목과 짧은 문장 목록을 넣고, 키 이름은 [Esc]처럼 감싸면 키 배지로 표시돼요.
// 그림을 붙이려면 문장 대신 {img: 큰따옴표 안의 그림 경로(assets/home/guide-이름.png), text: 문장} 모양으로 쓰세요.
window.moonlightGameGuides = [
  {
    id: 'shooting',
    name: '달토끼 슈팅',
    sections: [
      {title: '목표', items: [
        {img: "assets/home/guide-friend.png", text: '5개 구역을 지나며 수정을 깨서 동료 토끼를 구출해요.'},
        {img: "assets/home/guide-boss.png", text: '마지막에 최종 보스를 쓰러뜨리면 완주예요.'}
      ]},
      {title: '조작', items: [
        {img: "assets/home/guide-rabbit.png", text: '폰에서는 화면을 드래그해 움직여요. 총알은 자동으로 나가요.'},
        'PC 이동은 [방향키] 또는 [W][A][S][D]를 써요.',
        '폭탄은 화면의 폭탄 버튼이나 [Space] [Z] [X] [B]로 써요.',
        '[Esc]로 일시정지해요.'
      ]},
      {title: '아이템과 폭탄', items: [
        {img: "assets/home/guide-star.png", text: '+1 구슬을 먹으면 무기가 강해져요.'},
        {img: "assets/home/guide-shield.png", text: '보호막을 먹으면 잠깐 공격을 막아요.'},
        {img: "assets/home/guide-bomb.png", text: '폭탄은 적에게 피해를 주고 적 탄을 지워요.'},
        '폭탄 1개로 시작해요. 구출 선물로 떨어진 폭탄을 먹으면 최대 3개까지 모을 수 있어요.'
      ]},
      {title: '난이도', items: [
        '시작할 때 쉬움·보통·어려움을 고를 수 있어요.',
        '보통과 어려움에서는 일부 적을 쓰러뜨릴 때 반격 탄이 나와요.'
      ]}
    ]
  },
  {
    id: 'blocks',
    name: '별빛 블록',
    sections: [
      {title: '목표', items: [
        {img: "assets/home/guide-block.png", text: '빈칸 없이 가로줄을 채우면 줄이 지워져요.'},
        '6줄마다 단계가 오르고, 60줄을 지우면 완주예요. 어려움은 20단계(120줄)까지 가요.',
        {img: "assets/home/guide-next.png", text: '오른쪽 위 ‘다음’에서 이어서 나올 블록 2개를 미리 볼 수 있어요.'}
      ]},
      {title: '조작', items: [
        '폰에서는 좌우로 밀어 이동하고, 탭해서 돌려요.',
        '아래로 짧게 밀면 두 칸, 길게 쓸면 바로 떨어져요.',
        'PC 이동은 [←] [→], 내리기는 [↓], 회전은 [↑], 반대 회전은 [Z]예요.',
        '[Space]로 즉시 낙하하고 [Esc]로 일시정지해요.',
        '일시정지 창의 ‘화면 설명’으로 화면 안내를 다시 볼 수 있어요.'
      ]},
      {title: '별빛 기술', items: [
        '한 번에 여러 줄을 지우거나 연속으로 줄을 지우면 별빛이 모여요.',
        {img: "assets/home/guide-vertical.png", text: '세로 삭제는 별빛 ★3을 써요 ([M]).'},
        {img: "assets/home/guide-cross.png", text: '십자 삭제는 별빛 ★5를 써요 ([N]).'}
      ]},
      {title: '가로 삭제', items: [
        {img: "assets/home/guide-hidden-star.png", text: '별먼지 바닥 속 금빛 숨은 별을 지우면 가로 삭제 1개를 얻어요. 최대 1개까지 보관해요.'},
        {img: "assets/home/guide-line.png", text: '가로 삭제 버튼이나 [B]로 조준해요. 같은 줄을 다시 누르거나 [Enter]로 지워요.'}
      ]},
      {title: '난이도와 별먼지 바닥', items: [
        '쉬움·보통·어려움이 있어요. 보통과 어려움은 블록이 더 빨리 떨어져요.',
        '별먼지 바닥은 쉬움·보통 3단계부터, 어려움 2단계부터 올라와요.'
      ]}
    ]
  },
  {
    id: 'mines',
    name: '별빛 지뢰찾기',
    sections: [
      {title: '목표', items: [
        '밤하늘 칸 속에 숨은 먹구름을 피해서 나머지 칸을 모두 열면 별자리가 밝아지며 깨요.',
        '숫자는 그 칸 둘레 8칸에 숨은 먹구름 수예요.',
        '첫 칸은 언제나 안전하고, 찍지 않아도 풀 수 있는 판만 나와요.'
      ]},
      {title: '조작', items: [
        '폰: 칸을 누르면 열려요. 먹구름이 있을 것 같은 칸은 길게 눌러 먹구름 표시(금색 달)를 해요. 표시한 칸은 실수로 눌러도 안 열려요.',
        '길게 누르기가 불편하면 아래 [먹구름 표시]를 켜세요. 켜져 있는 동안(금색) 칸을 누르면 달이 붙어요. 다시 누르면 꺼져요.',
        '열린 숫자를 누르면, 둘레 먹구름 표시가 숫자만큼일 때 나머지 둘레를 한 번에 열어요.',
        'PC: 왼쪽 클릭 열기, 오른쪽 클릭 먹구름 표시. [방향키]·[W][A][S][D]로 옮기고 [Space] 열기, [F] 먹구름 표시, [Esc] 일시정지.'
      ]},
      {title: '난이도', items: [
        '쉬움 9×9 먹구름 10개, 보통 9×13 20개, 어려움 10×16 32개.',
        '깨면 [다음 판]으로 이어져요. 몇 판 연속으로 깼는지가 기록돼요. 지면 0부터 다시 시작해요.'
      ]}
    ]
  },
  {
    id: 'bubble',
    name: '달토끼 버블건',
    sections: [
      {title: '목표', items: [
        '버블 총으로 악당을 거품에 가두고, 갇힌 거품에 몸으로 부딪쳐 터뜨려요. 악당을 다 잡으면 다음 판!',
        '터진 악당은 별사탕이 돼요. 붙어 있는 거품은 줄줄이 같이 터지고, 한 번에 여러 마리를 잡으면 별사탕 점수가 두 배씩 올라가요.',
        '갇힌 악당을 오래 두거나 한 판을 너무 오래 끌면 악당이 화나서 빨라져요.',
        '모두 30판이에요. 4·12·16·24·28판에는 위쪽에 하트 거품이 잠깐 나타나요(목숨은 5개까지, 가득이면 +10,000점). 8·20·30판에 대장이 나오고, 대장은 거품을 여러 번 맞히면 큰 거품에 갇혀요. 30판을 깨면 더 빠른 2바퀴째가 시작돼요.',
        '5·10·15·25판은 탑 오르기 판이에요. 화면이 토끼를 따라 올라가고, 꼭대기의 달에 닿으면 클리어예요.',
        '[달·토·끼·버·블·건] 글자 거품 6개를 모으면 목숨 +1, 그 판은 바로 클리어!',
        '번개·물·별 특수 거품을 터뜨리면 악당을 한꺼번에 잡아요. 물줄기는 발판을 따라 흐르며 악당을 쓸어 가요.',
        '판마다 한 번 나오는 아이템(신발·막대사탕·사탕·물약·우산·폭죽)을 주우면 힘이 세져요. 한 판을 너무 오래 끌면 그림자 유령이 쫓아와요.'
      ]},
      {title: '조작', items: [
        '폰: 왼쪽 [◀ ▶]로 걷고(손가락을 떼지 않고 미끄러져도 돼요), 오른쪽 [점프]·[버블 총]. 버블 총은 누르고 있으면 계속 쏴요.',
        '발판은 아래에서 뚫고 올라갈 수 있어요. 바닥 구멍으로 떨어지면 맨 위에서 나와요.',
        '점프를 누른 채 거품 위에 떨어지면 거품을 밟고 튀어 올라요.',
        'PC: [←][→]·[A][D] 이동, [↑]·[W]·[Space] 점프, [X]·[J] 쏘기, [Esc] 일시정지.'
      ]}
    ]
  },
  {
    id: 'logic',
    name: '별빛 네모로직',
    sections: [
      {title: '목표', items: [
        '숫자를 보고 칸을 칠하면 밤하늘에 숨은 그림이 나타나요. 그림 60장을 모아 별그림 책을 채워요.',
        '왼쪽 숫자는 가로줄, 위쪽 숫자는 세로줄이에요. 3이면 이어서 3칸을 칠해요.',
        '2 1이면 2칸을 칠하고, 한 칸 이상 띄운 다음 1칸을 칠해요.',
        '찍지 않아도 숫자만 보고 풀 수 있는 문제만 나와요.'
      ]},
      {title: '조작', items: [
        '폰: 칸을 누르면 칠해져요. 누른 채 밀면 여러 칸을 한 번에 칠해요. 손을 떼기 전에는 되돌려도 돼요. 줄에서 멀리 벗어나 떼면 취소돼요.',
        '빈칸이 확실한 곳은 길게 눌러 ✕를 붙여요. 아래 [✕ 표시]를 켜 두고 눌러도 돼요. ✕를 다시 누르면 지워져요.',
        'PC: 왼쪽 클릭 칠하기, 오른쪽 클릭 ✕. [방향키]·[W][A][S][D]로 옮기고 [Space] 칠하기, [X] ✕ 표시, [H] 힌트, [Esc] 일시정지.'
      ]},
      {title: '하트와 힌트', items: [
        '빈칸을 칠하면 하트가 하나 줄어요. 끝났을 때 남은 하트만큼 별을 받아요.',
        '하트를 다 써도 이어서 할 수 있어요. 그때 별은 1개예요.',
        '힌트를 한 번 누르면 볼 줄을 금색으로 알려 줘요. 한 번 더 누르면 칸을 채워 줘요(한 판에 3번).'
      ]},
      {title: '난이도', items: [
        '쉬움 5×5와 8×8, 보통 10×10, 어려움 10×15. 그림은 20장씩이에요.',
        '하던 판은 저절로 저장돼서 다음에 이어서 할 수 있어요.'
      ]}
    ]
  },
  {
    id: 'cards',
    name: '카드 뒤집기',
    sections: [
      {title: '목표', items: [
        '같은 그림 두 장을 찾으면 카드가 사라지고, 뒤에 숨은 그림이 조금씩 나타나요.',
        '카드를 모두 걷어 내면 그림을 얻어요. 숨은 그림 27장을 모아 그림책을 채워요.'
      ]},
      {title: '조작', items: [
        '폰: 카드를 누르면 뒤집혀요. 틀린 두 장은 잠시 뒤 덮여요. 기다리지 않고 다음 카드를 눌러도 돼요.',
        '[살짝 보기]를 누르면 지금 열 수 있는 카드를 잠깐 보여 줘요.',
        'PC: 마우스로 누르거나 [방향키]·[W][A][S][D]로 옮기고 [Space]로 뒤집어요. [H] 살짝 보기, [Esc] 일시정지.'
      ]},
      {title: '2단과 3단', items: [
        '위에 놓인 카드부터 열어요. 위 카드가 사라지면 아래 카드가 잠깐 앞면을 보여 주고, 열 수 있게 돼요.',
        '짝은 대부분 같은 단에 있지만, 몇 쌍은 윗단과 아랫단에 나뉘어 있어요. 짝이 아래에 깔려 있어서 틀린 것은 실수로 세지 않아요.'
      ]},
      {title: '별과 난이도', items: [
        '별 3개로 시작해요. 이미 본 카드를 다시 틀리면 실수로 세고, 실수가 쌓이면 별이 줄어요. 처음 본 카드는 틀려도 괜찮아요.',
        '유아용 큰 카드 6장, 쉬움 한 면 12장, 보통 2단 24장, 어려움 3단 38장. 숨은 그림은 유아용 3장, 쉬움·보통·어려움 8장씩이에요.',
        '난이도 창에서 난이도 옆 동그란 화살표를 누르면 언제든 1번 그림부터 다시 할 수 있어요. 별과 모은 그림은 그대로 남아요.'
      ]}
    ]
  },
  {
    id: 'hidden',
    name: '숨은그림찾기',
    sections: [
      {title: '목표', items: [
        '수첩에 나온 물건들이 그림 속에 숨어 있어요. 모두 찾으면 끝나요.',
        '나오는 물건은 할 때마다 달라져요. 그림 15장을 유아용·쉬움·보통·어려움으로 하나씩 채워요.',
        '유아용은 물건이 크고 잘 보여요. 나머지는 그림 속에 녹아 있어서 꼭꼭 숨은 것도 있어요.'
      ]},
      {title: '조작', items: [
        '폰: 찾은 자리를 눌러요. [+] [−] 단추나 두 손가락으로 그림을 키우고 줄여요. 밀면 옮겨져요.',
        '수첩의 [접기]를 누르면 그림이 더 넓게 보여요.',
        'PC: 마우스로 누르고 휠로 크게 봐요. [방향키]·[W][A][S][D]로 옮기고 [Space]로 골라요. [H] 힌트, [+] [−] 크기, [Esc] 일시정지.'
      ]},
      {title: '별과 힌트', items: [
        '별 3개로 시작해요. 없는 자리를 여러 번 누르면 별이 줄어요. 지는 일은 없어요.',
        '힌트를 누르면 물건 하나가 있는 곳으로 그림이 옮겨 가고 동그라미로 알려 줘요(한 판에 3번).'
      ]},
      {title: '난이도', items: [
        '쉬움 물건 6개, 보통 8개, 어려움 10개. 어려울수록 물건이 작고 그림에 더 잘 섞여요.',
        '어려움은 찾을 물건을 그림자로만 보여 줘요.',
        '난이도 창에서 난이도 옆 동그란 화살표를 누르면 언제든 1번 그림부터 다시 할 수 있어요. 별과 모은 그림은 그대로 남아요.'
      ]}
    ]
  },
  {
    id: 'music',
    name: '음악 상자',
    sections: [
      {title: '음악 듣기', items: [
        '홈 위쪽 [음악 상자]를 누르고 곡을 고르면 음악만 들을 수 있어요. 곡 앞의 네모를 눌러 여러 곡을 고르면 고른 곡만 이어서 나와요. [3번]을 켜 두면 세 바퀴 돌고 저절로 꺼지고, 끄면 한 바퀴만 나와요. 홈으로 돌아와도 이어지고, 게임을 시작하면 멈춰요.',
        '차례로, 한 곡만, 섞어서 가운데 골라 들어요.'
      ]},
      {title: '게임 음악 고르기', items: [
        '[게임 음악 고르기]에서 게임마다 나올 곡을 바꿔요. ‘원래 음악’을 고르면 처음으로 돌아가요.',
        '슈팅의 대장·구출 장면과 버블건 대장 판에서는 원래 음악이 나와요.',
        'PC: [←][→] 앞 곡·다음 곡, [Esc] 오락실로.'
      ]}
    ]
  },
  {
    id: 'theater',
    name: '달빛 극장',
    sections: [
      {title: '보기', items: [
        '오락실 친구들이 나오는 짧은 애니메이션이에요. 1화와 2화는 달토끼 슈팅, 3화와 4화는 달토끼 버블건 이야기예요.',
        '목록에서 보고 싶은 이야기를 골라요. 보다가 [목록]을 누르면 돌아와요.',
        '화면을 누르면 멈추고, 다시 누르면 이어져요. 오른쪽 위 단추로 소리를 꺼요.',
        '아래 화살표로 앞 이야기와 다음 이야기를 골라요.',
        'PC: [Space] 멈춤·재생, [←][→] 이야기 고르기, [M] 소리, [Esc] 목록으로.'
      ]}
    ]
  }
];

(() => {
  const dialog = document.getElementById('home-guide');
  const opener = document.getElementById('home-guide-open');
  const close = document.getElementById('home-guide-close');
  const tabList = dialog.querySelector('[role=tablist]');
  const tabs = [];
  const panels = [];

  for (const guide of window.moonlightGameGuides) {
    const tab = document.createElement('button');
    const panel = document.createElement('div');
    tab.type = 'button';
    tab.id = 'home-guide-tab-' + guide.id;
    tab.textContent = guide.name;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'home-guide-panel-' + guide.id);
    panel.id = 'home-guide-panel-' + guide.id;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;

    for (const section of guide.sections) {
      const group = document.createElement('section');
      const title = document.createElement('h3');
      const list = document.createElement('ul');
      group.className = 'homeGuideSection';
      title.textContent = section.title;
      for (const item of section.items) {
        const entry = document.createElement('li');
        const text = typeof item === 'string' ? item : item.text;
        const line = document.createElement('span');
        if (item.img) {
          const icon = document.createElement('img');
          icon.src = item.img;
          icon.alt = '';
          icon.width = 36;
          entry.className = 'hasIcon';
          entry.append(icon, line);
        } else entry.append(line);
        text.split(/\[([^\]]+)\]/).forEach((part, index) => {
          if (index % 2 === 0) {
            line.append(part);
          } else {
            const key = document.createElement('kbd');
            key.textContent = part;
            line.append(key);
          }
        });
        list.append(entry);
      }
      group.append(title, list);
      panel.append(group);
    }

    const index = tabs.length;
    tab.addEventListener('click', () => selectTab(index));
    tabs.push(tab);
    panels.push(panel);
    tabList.append(tab);
    tabList.parentElement.append(panel);
  }

  function selectTab(index) {
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });
    panels[index].scrollTop = 0;
  }

  selectTab(0);
  tabList.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    const next = {
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (index < 0 || next === undefined) return;
    event.preventDefault();
    selectTab(next);
    tabs[next].focus();
  });
  opener.addEventListener('click', () => dialog.showModal());
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => opener.focus({preventScroll: true}));
  let startedOnBackdrop = false;
  dialog.addEventListener('pointerdown', event => {
    startedOnBackdrop = event.target === dialog;
  });
  dialog.addEventListener('click', event => {
    if (startedOnBackdrop && event.target === dialog) dialog.close();
    startedOnBackdrop = false;
  });
})();
