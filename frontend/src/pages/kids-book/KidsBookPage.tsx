import {
  BookOpen,
  Castle,
  Heart,
  Loader2,
  MessageSquareText,
  Mountain,
  RefreshCw,
  Send,
  Sparkles,
  Theater,
  Users,
  WandSparkles,
  Waves,
} from 'lucide-react';
import { FormEvent, ReactNode, useMemo, useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { env } from '../../shared/config/env';
import { trackEvent, trackException } from '../../shared/lib/analytics';

type Choice = {
  id: string;
  label: string;
  value: string;
  detail?: string;
  icon: ReactNode;
  tone: 'blue' | 'green' | 'amber' | 'rose' | 'sky' | 'violet';
};

type StoryPagePayload = {
  page_number: number;
  text: string;
  illustration_hint?: string;
};

type StoryResponse = {
  request_id?: string;
  child_name: string;
  child_age: number;
  pages: StoryPagePayload[];
  blueprint?: {
    world?: string;
    moral?: string;
  };
};

type StoryDraft = {
  source: 'backend' | 'sample';
  title: string;
  requestId?: string;
  pages: StoryPagePayload[];
};

type StoryMakerView = 'build' | 'edit' | 'play';

type RevisionMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
};

const KIDS_BOOK_GENERATION_TIMEOUT_MS = 300_000;

const names = ['지우', '서윤', '하린', '민호', '도윤', '유나', '시우', '라온', '아린', '준서'];
const ageChoices = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const pageChoices = [5, 6, 8, 10, 12];

const worlds: Choice[] = [
  {
    id: 'moon-forest',
    label: 'Moon Forest',
    value: '달빛이 내려앉는 숲속 마을',
    detail: 'soft night lights',
    icon: <Sparkles size={24} aria-hidden />,
    tone: 'violet',
  },
  {
    id: 'sea-town',
    label: 'Sea Town',
    value: '반짝이는 바닷가 작은 마을',
    detail: 'waves and shells',
    icon: <Waves size={24} aria-hidden />,
    tone: 'sky',
  },
  {
    id: 'cloud-castle',
    label: 'Cloud Castle',
    value: '구름 위에 떠 있는 작은 성',
    detail: 'bright halls',
    icon: <Castle size={24} aria-hidden />,
    tone: 'blue',
  },
  {
    id: 'quiet-mountain',
    label: 'Star Hill',
    value: '별빛이 모이는 조용한 언덕',
    detail: 'wide sky',
    icon: <Mountain size={24} aria-hidden />,
    tone: 'green',
  },
  {
    id: 'library-train',
    label: 'Book Train',
    value: '책장 사이를 달리는 작은 기차역',
    detail: 'story tracks',
    icon: <BookOpen size={24} aria-hidden />,
    tone: 'amber',
  },
  {
    id: 'garden-lab',
    label: 'Garden Lab',
    value: '꽃과 발명품이 함께 자라는 정원 연구소',
    detail: 'tiny inventions',
    icon: <WandSparkles size={24} aria-hidden />,
    tone: 'green',
  },
  {
    id: 'rainbow-market',
    label: 'Rainbow Market',
    value: '무지개 천막이 펼쳐진 토요일 시장',
    detail: 'colorful stalls',
    icon: <Heart size={24} aria-hidden />,
    tone: 'rose',
  },
  {
    id: 'snow-school',
    label: 'Snow School',
    value: '눈송이 친구들이 다니는 포근한 학교',
    detail: 'quiet classroom',
    icon: <Mountain size={24} aria-hidden />,
    tone: 'sky',
  },
  {
    id: 'toy-island',
    label: 'Toy Island',
    value: '장난감 배들이 쉬어 가는 작은 섬',
    detail: 'playful harbor',
    icon: <Waves size={24} aria-hidden />,
    tone: 'blue',
  },
  {
    id: 'cookie-moon',
    label: 'Cookie Moon',
    value: '쿠키 향이 나는 둥근 달 마을',
    detail: 'sweet lights',
    icon: <Sparkles size={24} aria-hidden />,
    tone: 'violet',
  },
];

const friends: Choice[] = [
  {
    id: 'star-guide',
    label: 'Star Guide',
    value: '길을 잘 찾는 별빛 친구',
    detail: 'kind helper',
    icon: <Sparkles size={24} aria-hidden />,
    tone: 'amber',
  },
  {
    id: 'tiny-robot',
    label: 'Tiny Robot',
    value: '상상력이 많은 작은 로봇',
    detail: 'clever maker',
    icon: <WandSparkles size={24} aria-hidden />,
    tone: 'blue',
  },
  {
    id: 'book-keeper',
    label: 'Book Keeper',
    value: '이야기를 모으는 도서관 친구',
    detail: 'gentle reader',
    icon: <BookOpen size={24} aria-hidden />,
    tone: 'rose',
  },
  {
    id: 'team',
    label: 'Friend Team',
    value: '서로를 챙기는 친구들',
    detail: 'together',
    icon: <Users size={24} aria-hidden />,
    tone: 'green',
  },
  {
    id: 'brave-bunny',
    label: 'Brave Bunny',
    value: '귀는 작지만 마음은 큰 토끼 친구',
    detail: 'soft courage',
    icon: <Heart size={24} aria-hidden />,
    tone: 'rose',
  },
  {
    id: 'paper-dragon',
    label: 'Paper Dragon',
    value: '종이 날개로 하늘을 배우는 작은 용',
    detail: 'gentle flyer',
    icon: <WandSparkles size={24} aria-hidden />,
    tone: 'violet',
  },
  {
    id: 'wave-dolphin',
    label: 'Wave Friend',
    value: '파도 소리를 들려주는 돌고래 친구',
    detail: 'sea guide',
    icon: <Waves size={24} aria-hidden />,
    tone: 'sky',
  },
  {
    id: 'garden-fox',
    label: 'Garden Scout',
    value: '잃어버린 씨앗을 잘 찾는 정원 친구',
    detail: 'careful finder',
    icon: <Mountain size={24} aria-hidden />,
    tone: 'green',
  },
  {
    id: 'sleepy-cloud',
    label: 'Sleepy Cloud',
    value: '느릿느릿 생각하는 작은 구름 친구',
    detail: 'calm buddy',
    icon: <Sparkles size={24} aria-hidden />,
    tone: 'blue',
  },
  {
    id: 'music-box',
    label: 'Music Box',
    value: '노래로 길을 알려주는 오르골 친구',
    detail: 'little melody',
    icon: <BookOpen size={24} aria-hidden />,
    tone: 'amber',
  },
];

const conflicts: Choice[] = [
  {
    id: 'lost-light',
    label: 'Lost Lights',
    value: '마을 축제에 쓸 작은 불빛들이 사라졌다',
    icon: <Sparkles size={24} aria-hidden />,
    tone: 'amber',
  },
  {
    id: 'closed-door',
    label: 'Quiet Door',
    value: '새로운 방의 문이 열리지 않아 모두가 기다린다',
    icon: <Castle size={24} aria-hidden />,
    tone: 'blue',
  },
  {
    id: 'cloud-map',
    label: 'Cloud Map',
    value: '소중한 지도가 바람에 흩어졌다',
    icon: <Waves size={24} aria-hidden />,
    tone: 'sky',
  },
  {
    id: 'missing-seed',
    label: 'Missing Seed',
    value: '내일 피어야 할 씨앗 하나가 보이지 않는다',
    icon: <Mountain size={24} aria-hidden />,
    tone: 'green',
  },
  {
    id: 'sleepy-bell',
    label: 'Sleepy Bell',
    value: '아침을 알려야 할 종이 깊이 잠들었다',
    icon: <BookOpen size={24} aria-hidden />,
    tone: 'rose',
  },
  {
    id: 'mixed-colors',
    label: 'Mixed Colors',
    value: '그림 축제의 색깔들이 모두 뒤섞였다',
    icon: <WandSparkles size={24} aria-hidden />,
    tone: 'violet',
  },
  {
    id: 'tiny-bridge',
    label: 'Tiny Bridge',
    value: '작은 다리가 흔들려 친구들이 건너지 못한다',
    icon: <Users size={24} aria-hidden />,
    tone: 'green',
  },
  {
    id: 'lost-song',
    label: 'Lost Song',
    value: '잠자리 노래의 마지막 소절이 사라졌다',
    icon: <Heart size={24} aria-hidden />,
    tone: 'amber',
  },
  {
    id: 'shy-star',
    label: 'Shy Star',
    value: '부끄러운 별 하나가 밤하늘에 나오지 않는다',
    icon: <Sparkles size={24} aria-hidden />,
    tone: 'blue',
  },
];

const morals: Choice[] = [
  {
    id: 'friendship',
    label: 'Friendship',
    value: '우정',
    icon: <Users size={24} aria-hidden />,
    tone: 'green',
  },
  {
    id: 'courage',
    label: 'Courage',
    value: '용기',
    icon: <Sparkles size={24} aria-hidden />,
    tone: 'blue',
  },
  {
    id: 'family',
    label: 'Family Love',
    value: '가족 사랑',
    icon: <Heart size={24} aria-hidden />,
    tone: 'rose',
  },
  {
    id: 'sharing',
    label: 'Sharing',
    value: '나눔',
    icon: <WandSparkles size={24} aria-hidden />,
    tone: 'amber',
  },
  {
    id: 'patience',
    label: 'Patience',
    value: '기다림',
    icon: <BookOpen size={24} aria-hidden />,
    tone: 'sky',
  },
  {
    id: 'honesty',
    label: 'Honesty',
    value: '정직',
    icon: <Heart size={24} aria-hidden />,
    tone: 'blue',
  },
  {
    id: 'curiosity',
    label: 'Curiosity',
    value: '호기심',
    icon: <Sparkles size={24} aria-hidden />,
    tone: 'violet',
  },
  {
    id: 'care',
    label: 'Care',
    value: '배려',
    icon: <Users size={24} aria-hidden />,
    tone: 'green',
  },
  {
    id: 'confidence',
    label: 'Confidence',
    value: '자신감',
    icon: <WandSparkles size={24} aria-hidden />,
    tone: 'rose',
  },
  {
    id: 'promise',
    label: 'Promise',
    value: '약속',
    icon: <Castle size={24} aria-hidden />,
    tone: 'amber',
  },
];

export function KidsBookPage() {
  const [childName, setChildName] = useState(names[0]);
  const [childAge, setChildAge] = useState(ageChoices[1]);
  const [pageCount, setPageCount] = useState(pageChoices[1]);
  const [worldId, setWorldId] = useState(worlds[0].id);
  const [friendId, setFriendId] = useState(friends[0].id);
  const [conflictId, setConflictId] = useState(conflicts[0].id);
  const [moralId, setMoralId] = useState(morals[0].id);
  const [customName, setCustomName] = useState('');
  const [customAge, setCustomAge] = useState('');
  const [customPageCount, setCustomPageCount] = useState('');
  const [customWorld, setCustomWorld] = useState('');
  const [customFriend, setCustomFriend] = useState('');
  const [customConflict, setCustomConflict] = useState('');
  const [customMoral, setCustomMoral] = useState('');
  const [story, setStory] = useState<StoryDraft>(() => createSampleStory());
  const [storyView, setStoryView] = useState<StoryMakerView>('build');
  const [selectedPageNo, setSelectedPageNo] = useState(1);
  const [theaterPageIndex, setTheaterPageIndex] = useState(0);
  const [theaterMood, setTheaterMood] = useState('Gentle');
  const [theaterVoice, setTheaterVoice] = useState('Soft');
  const [theaterMusic, setTheaterMusic] = useState('Quiet');
  const [revisionText, setRevisionText] = useState('');
  const [revisionMessages, setRevisionMessages] = useState<RevisionMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: '이야기를 만든 뒤, 바꾸고 싶은 페이지를 고르고 수정하고 싶은 점을 적어 주세요.',
    },
  ]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedWorld = useMemo(() => worlds.find((item) => item.id === worldId) ?? worlds[0], [worldId]);
  const selectedFriend = useMemo(() => friends.find((item) => item.id === friendId) ?? friends[0], [friendId]);
  const selectedConflict = useMemo(
    () => conflicts.find((item) => item.id === conflictId) ?? conflicts[0],
    [conflictId],
  );
  const selectedMoral = useMemo(() => morals.find((item) => item.id === moralId) ?? morals[0], [moralId]);
  const effectiveChildName = cleanedOrFallback(customName, childName);
  const effectiveChildAge = numberOrFallback(customAge, childAge, 2, 10);
  const effectivePageCount = numberOrFallback(customPageCount, pageCount, 5, 16);
  const effectiveWorld = cleanedOrFallback(customWorld, selectedWorld.value);
  const effectiveFriend = cleanedOrFallback(customFriend, selectedFriend.value);
  const effectiveConflict = cleanedOrFallback(customConflict, selectedConflict.value);
  const effectiveMoral = cleanedOrFallback(customMoral, selectedMoral.value);

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsGenerating(true);
    setNotice(null);
    trackEvent('kids_book_generation_requested', {
      backendConfigured: Boolean(env.kidsBookApiBaseUrl),
      world: selectedWorld.id,
      moral: selectedMoral.id,
      hasCustomWorld: Boolean(customWorld.trim()),
      hasCustomFriend: Boolean(customFriend.trim()),
      hasCustomProblem: Boolean(customConflict.trim()),
      hasCustomLesson: Boolean(customMoral.trim()),
    });

    try {
      const draft = env.kidsBookApiBaseUrl
        ? await generateWithKidsBookBackend({
            childName: effectiveChildName,
            childAge: effectiveChildAge,
            pageCount: effectivePageCount,
            world: effectiveWorld,
            friend: effectiveFriend,
            conflict: effectiveConflict,
            moral: effectiveMoral,
          })
        : createSampleStory({
            childName: effectiveChildName,
            childAge: effectiveChildAge,
            pageCount: effectivePageCount,
            world: effectiveWorld,
            friend: effectiveFriend,
            conflict: effectiveConflict,
            moral: effectiveMoral,
          });

      setStory(draft);
      setSelectedPageNo(draft.pages[0]?.page_number ?? 1);
      setTheaterPageIndex(0);
      setRevisionMessages([
        {
          id: createId(),
          role: 'assistant',
          text: `${draft.pages.length}쪽짜리 이야기가 준비됐어요. 왼쪽에서 페이지를 고르고, 오른쪽 채팅에 바꾸고 싶은 점을 알려 주세요.`,
        },
      ]);
      setStoryView('edit');
      setNotice(draft.source === 'sample' ? 'Sample story is ready.' : 'Story is ready.');
      trackEvent('kids_book_generation_completed', { source: draft.source, pageCount: draft.pages.length });
    } catch (error) {
      const fallback = createSampleStory({
        childName: effectiveChildName,
        childAge: effectiveChildAge,
        pageCount: effectivePageCount,
        world: effectiveWorld,
        friend: effectiveFriend,
        conflict: effectiveConflict,
        moral: effectiveMoral,
      });
      setStory(fallback);
      setSelectedPageNo(fallback.pages[0]?.page_number ?? 1);
      setTheaterPageIndex(0);
      setRevisionMessages([
        {
          id: createId(),
          role: 'assistant',
          text: 'Backend was not available, so a sample story is ready. You can still leave revision notes here.',
        },
      ]);
      setStoryView('edit');
      setNotice('Backend was not available, so a sample story is ready.');
      if (error instanceof Error) {
        trackException(error, { feature: 'kids_book_generation' });
      }
    } finally {
      setIsGenerating(false);
    }
  }

  function handleRevisionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = revisionText.trim();
    if (!cleaned) return;

    const page = story.pages.find((item) => item.page_number === selectedPageNo);
    setRevisionMessages((current) => [
      ...current,
      {
        id: createId(),
        role: 'user',
        text: `Page ${selectedPageNo}: ${cleaned}`,
      },
      {
        id: createId(),
        role: 'assistant',
        text: page
          ? `수정 요청을 받았어요. "${page.text.split('\n')[0].slice(0, 34)}..." 페이지에 반영할 메모로 저장했어요.`
          : '수정 요청을 받았어요. 다음 story revision API가 연결되면 이 내용을 재생성 요청으로 보낼 수 있어요.',
      },
    ]);
    setRevisionText('');
    trackEvent('kids_book_revision_requested', { pageNumber: selectedPageNo });
  }

  return (
    <section className="kids-book-page">
      {storyView === 'build' ? (
        <>
          <div className="kids-book-hero" aria-labelledby="kids-book-title">
            <div className="kids-book-hero__copy">
              <p className="eyebrow">Story Maker</p>
              <h1 id="kids-book-title">A gentle story from bright choices.</h1>
              <p>Pick a name, a place, a friend, and a little lesson.</p>
            </div>
          </div>

          <form className="kids-book-workspace" onSubmit={handleGenerate}>
            <section className="kids-book-builder" aria-label="Story choices">
              <ChoiceSection title="Hero name">
                <div className="kids-chip-row">
                  {names.map((name) => (
                    <ChoiceChip
                      key={name}
                      active={!customName.trim() && name === childName}
                      onClick={() => {
                        setChildName(name);
                        setCustomName('');
                      }}
                    >
                      {name}
                    </ChoiceChip>
                  ))}
                  <CustomChipField
                    id="story-custom-name"
                    label="My name"
                    value={customName}
                    placeholder="초록이"
                    maxLength={20}
                    onChange={setCustomName}
                  />
                </div>
              </ChoiceSection>

              <ChoiceSection title="Age">
                <div className="kids-chip-row">
                  {ageChoices.map((age) => (
                    <ChoiceChip
                      key={age}
                      active={!customAge.trim() && age === childAge}
                      onClick={() => {
                        setChildAge(age);
                        setCustomAge('');
                      }}
                    >
                      {age}
                    </ChoiceChip>
                  ))}
                  <NumberChipField
                    id="story-custom-age"
                    label="My age"
                    value={customAge}
                    min={2}
                    max={10}
                    onChange={setCustomAge}
                  />
                </div>
              </ChoiceSection>

              <ChoiceSection title="World">
                <ChoiceGrid
                  choices={worlds}
                  selectedId={worldId}
                  onSelect={(id) => {
                    setWorldId(id);
                    setCustomWorld('');
                  }}
                  custom={
                    <CustomChoiceField
                      id="story-custom-world"
                      label="My World"
                      value={customWorld}
                      placeholder="반짝이는 공룡 박물관"
                      maxLength={80}
                      icon={<WandSparkles size={24} aria-hidden />}
                      onChange={setCustomWorld}
                    />
                  }
                />
              </ChoiceSection>

              <ChoiceSection title="Friend">
                <ChoiceGrid
                  choices={friends}
                  selectedId={friendId}
                  onSelect={(id) => {
                    setFriendId(id);
                    setCustomFriend('');
                  }}
                  custom={
                    <CustomChoiceField
                      id="story-custom-friend"
                      label="My Friend"
                      value={customFriend}
                      placeholder="말하는 연필 친구"
                      maxLength={80}
                      icon={<Users size={24} aria-hidden />}
                      onChange={setCustomFriend}
                    />
                  }
                />
              </ChoiceSection>

              <ChoiceSection title="Small problem">
                <ChoiceGrid
                  choices={conflicts}
                  selectedId={conflictId}
                  onSelect={(id) => {
                    setConflictId(id);
                    setCustomConflict('');
                  }}
                  custom={
                    <CustomChoiceField
                      id="story-custom-problem"
                      label="My Problem"
                      value={customConflict}
                      placeholder="생일 초대장이 바람에 날아갔어요"
                      maxLength={100}
                      icon={<Sparkles size={24} aria-hidden />}
                      onChange={setCustomConflict}
                    />
                  }
                />
              </ChoiceSection>

              <ChoiceSection title="Lesson">
                <ChoiceGrid
                  choices={morals}
                  selectedId={moralId}
                  onSelect={(id) => {
                    setMoralId(id);
                    setCustomMoral('');
                  }}
                  custom={
                    <CustomChoiceField
                      id="story-custom-lesson"
                      label="My Lesson"
                      value={customMoral}
                      placeholder="천천히 해도 괜찮아"
                      maxLength={40}
                      icon={<Heart size={24} aria-hidden />}
                      onChange={setCustomMoral}
                    />
                  }
                />
              </ChoiceSection>

              <ChoiceSection title="Length">
                <div className="kids-chip-row">
                  {pageChoices.map((count) => (
                    <ChoiceChip
                      key={count}
                      active={!customPageCount.trim() && count === pageCount}
                      onClick={() => {
                        setPageCount(count);
                        setCustomPageCount('');
                      }}
                    >
                      {count} pages
                    </ChoiceChip>
                  ))}
                  <NumberChipField
                    id="story-custom-page-count"
                    label="My pages"
                    value={customPageCount}
                    min={5}
                    max={16}
                    onChange={setCustomPageCount}
                  />
                </div>
              </ChoiceSection>

              <div className="kids-book-actions">
                <Button
                  type="submit"
                  icon={isGenerating ? <Loader2 className="spin" size={18} /> : <WandSparkles size={18} />}
                >
                  {isGenerating ? 'Making story' : 'Make story'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  icon={<RefreshCw size={18} />}
                  onClick={() => {
                    const sample = createSampleStory({
                      childName: effectiveChildName,
                      childAge: effectiveChildAge,
                      pageCount: effectivePageCount,
                      world: effectiveWorld,
                      friend: effectiveFriend,
                      conflict: effectiveConflict,
                      moral: effectiveMoral,
                    });
                    setStory(sample);
                    setSelectedPageNo(sample.pages[0]?.page_number ?? 1);
                    setStoryView('edit');
                    setNotice('Sample story is refreshed.');
                  }}
                >
                  Shuffle sample
                </Button>
              </div>
              {notice ? <p className="kids-book-notice">{notice}</p> : null}
            </section>

            <section className="story-preview" aria-label="Story preview">
              <div className="story-preview__header">
                <div>
                  <p className="eyebrow">{story.source === 'backend' ? 'Generated' : 'Sample'}</p>
                  <h2>{story.title}</h2>
                </div>
                {story.requestId ? <span>{story.requestId}</span> : null}
              </div>
              <div className="story-pages">
                {story.pages.slice(0, 4).map((page) => (
                  <article key={page.page_number} className="story-page-card">
                    <span>Page {page.page_number}</span>
                    <p>{page.text}</p>
                  </article>
                ))}
              </div>
            </section>
          </form>
        </>
      ) : storyView === 'edit' ? (
        <StoryEditView
          story={story}
          selectedPageNo={selectedPageNo}
          revisionText={revisionText}
          revisionMessages={revisionMessages}
          onBack={() => setStoryView('build')}
          onPlay={() => {
            setTheaterPageIndex(0);
            setStoryView('play');
          }}
          onSelectPage={setSelectedPageNo}
          onRevisionTextChange={setRevisionText}
          onRevisionSubmit={handleRevisionSubmit}
        />
      ) : (
        <StoryTheaterView
          story={story}
          pageIndex={theaterPageIndex}
          mood={theaterMood}
          voice={theaterVoice}
          music={theaterMusic}
          onBack={() => setStoryView('edit')}
          onPageIndexChange={setTheaterPageIndex}
          onMoodChange={setTheaterMood}
          onVoiceChange={setTheaterVoice}
          onMusicChange={setTheaterMusic}
        />
      )}
    </section>
  );
}

function StoryEditView({
  story,
  selectedPageNo,
  revisionText,
  revisionMessages,
  onBack,
  onPlay,
  onSelectPage,
  onRevisionTextChange,
  onRevisionSubmit,
}: {
  story: StoryDraft;
  selectedPageNo: number;
  revisionText: string;
  revisionMessages: RevisionMessage[];
  onBack: () => void;
  onPlay: () => void;
  onSelectPage: (pageNo: number) => void;
  onRevisionTextChange: (value: string) => void;
  onRevisionSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const selectedPage = story.pages.find((page) => page.page_number === selectedPageNo) ?? story.pages[0];

  return (
    <section className="story-edit-view">
      <div className="story-edit-heading">
        <div>
          <p className="eyebrow">{story.source === 'backend' ? 'Generated Story' : 'Sample Story'}</p>
          <h1>{story.title}</h1>
        </div>
        <Button type="button" variant="secondary" onClick={onBack}>
          Change choices
        </Button>
        <Button type="button" icon={<Theater size={18} />} onClick={onPlay}>
          Play theater
        </Button>
      </div>

      <div className="story-edit-grid">
        <aside className="story-page-list" aria-label="Generated story pages">
          {story.pages.map((page) => (
            <button
              key={page.page_number}
              type="button"
              aria-pressed={page.page_number === selectedPageNo}
              onClick={() => onSelectPage(page.page_number)}
            >
              <span>Page {page.page_number}</span>
              <strong>{page.text.split('\n')[0].slice(0, 54)}</strong>
            </button>
          ))}
        </aside>

        <article className="story-page-reader">
          <span>Page {selectedPage?.page_number ?? 1}</span>
          <p>{selectedPage?.text}</p>
        </article>

        <section className="story-revision-chat" aria-label="Story revision chat">
          <div className="story-revision-chat__header">
            <MessageSquareText size={20} aria-hidden />
            <h2>Revision chat</h2>
          </div>
          <div className="story-chat-log">
            {revisionMessages.map((message) => (
              <div key={message.id} className={`story-chat-message story-chat-message--${message.role}`}>
                {message.text}
              </div>
            ))}
          </div>
          <form className="story-chat-form" onSubmit={onRevisionSubmit}>
            <label htmlFor="story-revision-text">Revision request</label>
            <textarea
              id="story-revision-text"
              value={revisionText}
              placeholder="예: 3페이지를 더 웃기게 바꿔줘"
              onChange={(event) => onRevisionTextChange(event.target.value)}
            />
            <Button type="submit" icon={<Send size={18} />}>
              Send
            </Button>
          </form>
        </section>
      </div>
    </section>
  );
}

function StoryTheaterView({
  story,
  pageIndex,
  mood,
  voice,
  music,
  onBack,
  onPageIndexChange,
  onMoodChange,
  onVoiceChange,
  onMusicChange,
}: {
  story: StoryDraft;
  pageIndex: number;
  mood: string;
  voice: string;
  music: string;
  onBack: () => void;
  onPageIndexChange: (index: number) => void;
  onMoodChange: (value: string) => void;
  onVoiceChange: (value: string) => void;
  onMusicChange: (value: string) => void;
}) {
  const page = story.pages[pageIndex] ?? story.pages[0];
  const firstParagraph = page?.text.split('\n\n')[0] ?? '';
  const canGoBack = pageIndex > 0;
  const canGoNext = pageIndex < story.pages.length - 1;

  return (
    <section className="story-theater-view">
      <div className="story-edit-heading">
        <div>
          <p className="eyebrow">Story Theater</p>
          <h1>{story.title}</h1>
        </div>
        <Button type="button" variant="secondary" onClick={onBack}>
          Back to edit
        </Button>
      </div>

      <div className="story-theater-grid">
        <section className="story-theater-stage" aria-label="Story theater stage">
          <div className="story-theater-curtain">
            <Theater size={42} aria-hidden />
            <span>
              Page {page?.page_number ?? 1} / {story.pages.length}
            </span>
          </div>
          <article className={`story-theater-scene story-theater-scene--${mood.toLowerCase()}`}>
            <p>{firstParagraph}</p>
          </article>
          <div className="story-theater-controls">
            <Button
              type="button"
              variant="secondary"
              disabled={!canGoBack}
              onClick={() => onPageIndexChange(Math.max(0, pageIndex - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              disabled={!canGoNext}
              onClick={() => onPageIndexChange(Math.min(story.pages.length - 1, pageIndex + 1))}
            >
              Next scene
            </Button>
          </div>
        </section>

        <aside className="story-theater-options" aria-label="Story theater options">
          <TheaterOption label="Mood" values={['Gentle', 'Brave', 'Funny']} value={mood} onChange={onMoodChange} />
          <TheaterOption label="Voice" values={['Soft', 'Bright', 'Slow']} value={voice} onChange={onVoiceChange} />
          <TheaterOption label="Music" values={['Quiet', 'Adventure', 'Dreamy']} value={music} onChange={onMusicChange} />
        </aside>
      </div>
    </section>
  );
}

function TheaterOption({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="theater-option">
      <h2>{label}</h2>
      <div>
        {values.map((item) => (
          <button key={item} type="button" aria-pressed={item === value} onClick={() => onChange(item)}>
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

function ChoiceSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="choice-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

function ChoiceGrid({
  choices,
  selectedId,
  onSelect,
  custom,
}: {
  choices: Choice[];
  selectedId: string;
  onSelect: (id: string) => void;
  custom?: ReactNode;
}) {
  return (
    <div className="choice-grid">
      {choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          className={`choice-card choice-card--${choice.tone}`}
          aria-pressed={choice.id === selectedId}
          onClick={() => onSelect(choice.id)}
        >
          <span className="choice-card__icon">{choice.icon}</span>
          <span className="choice-card__label">{choice.label}</span>
          {choice.detail ? <span className="choice-card__detail">{choice.detail}</span> : null}
        </button>
      ))}
      {custom}
    </div>
  );
}

function ChoiceChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="kids-choice-chip" aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  );
}

function CustomChoiceField({
  id,
  label,
  value,
  placeholder,
  maxLength,
  icon,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  maxLength: number;
  icon: ReactNode;
  onChange: (value: string) => void;
}) {
  return (
    <label className="choice-card choice-card--custom" htmlFor={id}>
      <span className="choice-card__icon">{icon}</span>
      <span className="choice-card__label">{label}</span>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function CustomChipField({
  id,
  label,
  value,
  placeholder,
  maxLength,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  maxLength: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="kids-choice-chip kids-choice-chip--input" htmlFor={id}>
      <span>{label}</span>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function NumberChipField({
  id,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  min: number;
  max: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="kids-choice-chip kids-choice-chip--input" htmlFor={id}>
      <span>{label}</span>
      <input
        id={id}
        value={value}
        inputMode="numeric"
        placeholder={`${min}-${max}`}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 2))}
      />
    </label>
  );
}

async function generateWithKidsBookBackend(input: {
  childName: string;
  childAge: number;
  pageCount: number;
  world: string;
  friend: string;
  conflict: string;
  moral: string;
}): Promise<StoryDraft> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), KIDS_BOOK_GENERATION_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${env.kidsBookApiBaseUrl}/story/generate`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        child_name: input.childName,
        child_age: input.childAge,
        page_count: input.pageCount,
        world: input.world,
        character: `${input.childName}와 ${input.friend}`,
        conflict: input.conflict,
        narrative_flow: `${input.childName}가 ${input.friend}와 함께 단서를 찾고 서로 도우며 문제를 해결한다`,
        moral: input.moral,
      }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Kids book backend timed out while generating the story.');
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error(`Kids book backend returned ${response.status}`);
  }

  const payload = (await response.json()) as StoryResponse;
  if (!Array.isArray(payload.pages) || payload.pages.length === 0) {
    throw new Error('Kids book backend returned an empty story.');
  }

  return {
    source: 'backend',
    title: `${payload.child_name}의 이야기`,
    requestId: payload.request_id,
    pages: payload.pages,
  };
}

function createSampleStory(
  input: {
    childName?: string;
    childAge?: number;
    pageCount?: number;
    world?: string;
    friend?: string;
    conflict?: string;
    moral?: string;
  } = {},
): StoryDraft {
  const childName = input.childName ?? names[0];
  const childAge = input.childAge ?? 5;
  const pageCount = input.pageCount ?? 6;
  const world = input.world ?? worlds[0].value;
  const friend = input.friend ?? friends[0].value;
  const conflict = input.conflict ?? conflicts[0].value;
  const moral = input.moral ?? morals[0].value;
  const ageTone =
    childAge <= 4
      ? '짧고 포근한 말로'
      : childAge <= 7
        ? '따뜻하고 또렷한 말로'
        : '조금 더 깊이 생각할 수 있는 말로';
  const allPages: StoryPagePayload[] = [
    {
      page_number: 1,
      text: `${childName}는 ${world}에서 반짝이는 아침을 만났어요. 창문처럼 열린 하늘 사이로 작은 빛들이 내려왔고, 길가의 돌멩이들도 조용히 인사를 건넸지요.\n\n${childName}는 오늘만큼은 아주 특별한 일이 생길 것 같다고 생각했어요. 그래서 주머니에 작은 단추 하나를 넣고, 천천히 첫걸음을 내디뎠어요.`,
    },
    {
      page_number: 2,
      text: `얼마 지나지 않아 ${friend}가 조심스럽게 다가왔어요. 친구는 ${ageTone} 오늘의 길이 조금 낯설지만 함께 가면 괜찮을 거라고 말했어요.\n\n둘은 서로의 발걸음 소리에 맞춰 걸었어요. 빠르게 달리기보다, 주변을 살피며 작은 소리까지 들어 보기로 했답니다.`,
    },
    {
      page_number: 3,
      text: `그때 문제가 생겼어요. ${conflict}. 모두가 잠깐 멈춰 섰고, 바람도 숨을 죽인 것처럼 조용해졌어요.\n\n${childName}는 깜짝 놀랐지만 도망가지 않았어요. 손바닥을 가슴에 얹고 천천히 숨을 고른 뒤, “우리가 할 수 있는 작은 일부터 찾아보자”라고 말했어요.`,
    },
    {
      page_number: 4,
      text: `${childName}와 친구는 작은 단서를 하나씩 모으기 시작했어요. 반짝이는 가루, 살짝 접힌 종이, 누군가 지나간 발자국 같은 것들이 길 위에 남아 있었지요.\n\n한 번에 답을 찾지는 못했지만, 둘은 실망하지 않았어요. 친구가 지치면 ${childName}가 기다려 주고, ${childName}가 헷갈리면 친구가 옆에서 다시 길을 보여 주었어요.`,
    },
    {
      page_number: 5,
      text: `마침내 두 친구는 가장 중요한 단서를 발견했어요. 그 단서는 아주 작아서 혼자였다면 지나쳤을지도 몰라요. 하지만 함께 보았기 때문에, 둘은 그것을 알아차릴 수 있었답니다.\n\n문제는 천천히 풀리기 시작했어요. 그리고 ${childName}의 마음속에는 ${moral}이 조용히 빛났어요.`,
    },
    {
      page_number: 6,
      text: `해가 기울 무렵, ${world}에는 다시 편안한 웃음이 퍼졌어요. 누군가는 박수를 쳤고, 누군가는 따뜻한 차를 내어 주었어요.\n\n집으로 돌아온 ${childName}는 오늘의 일을 오래 기억하기로 했어요. 큰 용기란 늘 큰 소리로 나타나는 것이 아니라, 작은 마음을 포기하지 않는 데서 시작된다는 것도요.`,
    },
    {
      page_number: 7,
      text: `다음 날 아침, ${friend}가 다시 찾아왔어요. 둘은 어제보다 조금 더 넓은 길을 걸어 보기로 했어요.\n\n이번에는 문제가 생기지 않아도 서로를 도왔어요. 길가의 꽃에 물을 주고, 천천히 걷는 친구를 기다리고, 모르는 길 앞에서는 함께 지도를 펼쳤답니다.`,
    },
    {
      page_number: 8,
      text: `${world}의 저녁은 포근했어요. 별빛은 낮은 목소리로 반짝였고, 바람은 오늘의 이야기를 살짝 접어 베개 밑에 넣어 주는 것 같았지요.\n\n${childName}는 눈을 감으며 생각했어요. “내일도 나는 좋은 마음을 하나 골라 볼래.” 그렇게 이야기는 조용하고 따뜻하게 끝났어요.`,
    },
    {
      page_number: 9,
      text: `며칠 뒤, ${childName}는 같은 길에서 작은 표지판을 발견했어요. 표지판에는 “도움이 필요한 마음은 천천히 말해도 괜찮아요”라고 적혀 있었답니다.\n\n${childName}는 그 말을 오래 바라보았어요. 그리고 누군가 망설이고 있을 때 먼저 손을 내미는 사람이 되어 보기로 했어요.`,
    },
    {
      page_number: 10,
      text: `${friend}는 새로 만든 작은 가방을 보여 주었어요. 그 안에는 단서 노트, 반짝이는 끈, 그리고 서로에게 들려줄 칭찬 한마디가 들어 있었지요.\n\n둘은 가방을 번갈아 메며 걸었어요. 물건보다 마음을 함께 나누는 일이 더 든든하다는 것을 조금씩 알게 되었어요.`,
    },
    {
      page_number: 11,
      text: `어느 오후, ${world}에 보슬비가 내렸어요. 비는 문제를 만들지 않았지만, 길을 천천히 걷게 만들었어요.\n\n${childName}는 느려진 걸음 덕분에 못 보던 것들을 보았어요. 잎사귀 끝의 물방울, 조용히 웃는 창문, 그리고 기다려 주는 친구의 따뜻한 눈빛을요.`,
    },
    {
      page_number: 12,
      text: `그날 밤 ${childName}는 작은 그림을 그렸어요. 그림 속에는 ${friend}, ${world}, 그리고 함께 해결했던 일이 들어 있었어요.\n\n그림 아래에는 이렇게 적었어요. “우리는 작은 마음으로 큰 길을 찾았어.” 그 문장을 쓰자 ${moral}이 다시 한번 마음속에서 반짝였어요.`,
    },
    {
      page_number: 13,
      text: `새로운 친구가 찾아온 날도 있었어요. 그 친구는 처음이라 말을 거의 하지 못했지만, ${childName}는 재촉하지 않았어요.\n\n대신 옆자리를 살짝 비워 두었어요. 그리고 함께 앉아 하늘을 보았지요. 말보다 먼저 전해지는 다정함도 있다는 걸 배웠답니다.`,
    },
    {
      page_number: 14,
      text: `${world}의 사람들은 ${childName}와 ${friend}가 만든 작은 약속을 따라 해 보기 시작했어요. 급한 마음은 천천히 말하고, 어려운 일은 혼자 들지 않기로 한 약속이었어요.\n\n마을은 아주 크게 변하지는 않았지만, 조금 더 편안해졌어요. 작은 변화가 오래가면 큰 선물이 된다는 걸 모두가 느꼈어요.`,
    },
    {
      page_number: 15,
      text: `마지막으로 ${childName}는 처음 주머니에 넣었던 단추를 꺼냈어요. 그 단추는 아무 마법도 부리지 않았지만, 첫걸음을 기억하게 해 주었어요.\n\n“처음엔 떨렸지만, 그래도 시작했어.” ${childName}는 그렇게 말하며 단추를 작은 상자에 넣었어요.`,
    },
    {
      page_number: 16,
      text: `이야기의 끝에서 ${world}는 조용히 빛났어요. ${friend}는 내일도 같이 걷자고 말했고, ${childName}는 고개를 끄덕였어요.\n\n오늘의 교훈은 마음속에 남았어요. ${moral}. 그것은 다음 이야기에서도 ${childName}를 부드럽게 이끌어 줄 작은 별이 되었답니다.`,
    },
  ];

  return {
    source: 'sample',
    title: `${childName}와 반짝이는 선택`,
    pages: allPages.slice(0, pageCount).map((page, index) => ({ ...page, page_number: index + 1 })),
  };
}

function cleanedOrFallback(value: string, fallback: string) {
  const cleaned = value.trim();
  return cleaned || fallback;
}

function numberOrFallback(value: string, fallback: number, min: number, max: number) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function createId() {
  if ('crypto' in window && 'randomUUID' in window.crypto) {
    return window.crypto.randomUUID();
  }

  return `story-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
