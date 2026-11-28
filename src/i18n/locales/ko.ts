import type { Locale } from '../index';

const ko: Locale = {
	'settings.palette.heading': '팔레트',
	'settings.palette.empty': '색을 추가하면 전환을 시작합니다. 팔레트가 비어 있으면 원래 강조색을 사용합니다.',
	'settings.palette.item': '색 {index}',
	'settings.palette.add': '색 추가',

	'settings.transition.name': '보간 시간',
	'settings.transition.desc': '한 색에서 다음 색으로 넘어가는 데 걸리는 시간(초)입니다.',
	'settings.transition.invalid': '{min}초 이상으로 입력해 주세요.',
	'settings.hold.name': '머무는 시간',
	'settings.hold.desc': '다음 전환을 시작하기 전에 각 색에 머무는 시간(초)입니다. 0이면 쉬지 않고 흘러갑니다.',
	'settings.hold.invalid': '0초 이상으로 입력해 주세요.',
	'settings.colorSpace.name': '색 공간',
	'settings.colorSpace.desc': '색 사이를 보간할 색 공간입니다. 색 공간마다 중간에 거치는 색이 다릅니다.',
	'settings.colorSpace.oklch': 'OKLCH (밝기가 고르게)',
	'settings.colorSpace.hsl': 'HSL (색상환을 따라)',
	'settings.colorSpace.rgb': 'RGB (직선으로 섞기)',
};

export default ko;
