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
        '6줄마다 단계가 오르고, 60줄을 지우면 완주예요.',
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
